import type { FastifyBaseLogger } from "fastify";
import type { Env } from "../../config/env.js";
import { escapeHtml, looksLikeBot } from "../../lib/antispam.js";
import { keepAlive } from "../../lib/background.js";
import type { Clock } from "../../lib/clock.js";
import { toCsv } from "../../lib/csv.js";
import { notFound, validationError } from "../../lib/errors.js";
import { hashIp } from "../../lib/hash.js";
import { fakeId } from "../../lib/ids.js";
import type { Mailer } from "../../lib/mailer/types.js";
import { buildMeta, parsePagination } from "../../lib/pagination.js";
import { sanitizeText } from "../../lib/sanitize.js";
import { diffFields } from "../../lib/diff.js";
import type { AuditActor, AuditService } from "../audit/audit.service.js";
import type { CareersRepository } from "./careers.repository.js";
import type { CareerInterestBody } from "./careers.schemas.js";
import type { CareerOpening } from "../../generated/prisma/client.js";

const MAIL_WAIT_MS = 3000;
const EXPORT_ROW_CAP = 10_000;

export interface CareersServiceDeps {
  repo: CareersRepository;
  mailer: Mailer;
  clock: Clock;
  env: Env;
  audit: AuditService;
  invalidate: () => void;
  log: Pick<FastifyBaseLogger, "error">;
}

type OpeningRow = CareerOpening & { _count: { interests: number } };

const toPublicOpening = (o: CareerOpening) => ({
  id: o.id,
  title: o.title,
  location: o.location,
  type: o.type,
  description: o.description,
  createdAt: o.createdAt.toISOString(),
});

const toAdminOpening = (o: OpeningRow) => ({
  ...toPublicOpening(o),
  isActive: o.isActive,
  updatedAt: o.updatedAt.toISOString(),
  interestCount: o._count.interests,
});

export function createCareersService(deps: CareersServiceDeps) {
  const { repo, mailer, clock, env, audit, invalidate, log } = deps;
  const pending = new Set<Promise<void>>();

  async function notifyOwner(d: {
    name: string;
    email: string;
    roleInterest: string;
    message: string;
    resumeUrl: string | null;
  }): Promise<void> {
    try {
      const to = (await repo.notifyEmail()) || env.OWNER_NOTIFY_EMAIL;
      const text = [
        "A new careers interest arrived through the SK AURUM website.",
        "",
        `Name: ${d.name}`,
        `Email: ${d.email}`,
        `Role: ${d.roleInterest}`,
        `Resume: ${d.resumeUrl ?? "Not given"}`,
        "",
        "Message:",
        d.message,
      ].join("\n");
      const html =
        `<p>A new careers interest arrived through the SK AURUM website.</p>` +
        `<p><strong>Name:</strong> ${escapeHtml(d.name)}<br>` +
        `<strong>Email:</strong> ${escapeHtml(d.email)}<br>` +
        `<strong>Role:</strong> ${escapeHtml(d.roleInterest)}<br>` +
        `<strong>Resume:</strong> ${escapeHtml(d.resumeUrl ?? "Not given")}</p>` +
        `<p style="white-space:pre-wrap">${escapeHtml(d.message)}</p>`;
      await mailer.send({ to, subject: `Careers interest from ${d.name}`, text, html });
    } catch (err) {
      // The record is already saved; a mail failure must never lose it.
      log.error({ err }, "careers interest notification failed");
    }
  }

  return {
    async listPublicOpenings() {
      return (await repo.listActiveOpenings()).map(toPublicOpening);
    },

    async submitInterest(body: CareerInterestBody, ctx: { ip: string }) {
      if (looksLikeBot(body, clock())) return { id: fakeId(), status: "received" as const };

      const name = sanitizeText(body.name);
      const roleInterest = sanitizeText(body.roleInterest);
      const message = sanitizeText(body.message, { multiline: true });
      const problems: Array<{ field: string; message: string }> = [];
      if (name.length < 2) problems.push({ field: "name", message: "Enter your name" });
      if (roleInterest.length < 2) {
        problems.push({ field: "roleInterest", message: "Enter the role you are interested in" });
      }
      if (message.length < 10) problems.push({ field: "message", message: "Message is too short" });
      if (problems.length > 0) throw validationError("Request validation failed", problems);

      if (body.openingId && !(await repo.openingExists(body.openingId))) {
        throw validationError("Request validation failed", [
          { field: "openingId", message: "Unknown opening" },
        ]);
      }
      const data = {
        name,
        email: body.email.toLowerCase(),
        roleInterest,
        message,
        resumeUrl: body.resumeUrl ?? null,
        openingId: body.openingId ?? null,
        ipHash: hashIp(ctx.ip, env.IP_HASH_SALT),
      };
      const saved = await repo.createInterest(data);

      const work = notifyOwner(data);
      pending.add(work);
      void work.finally(() => pending.delete(work));
      keepAlive(work);
      let timer: NodeJS.Timeout | undefined;
      try {
        await Promise.race([
          work,
          new Promise<void>((resolve) => {
            timer = setTimeout(resolve, MAIL_WAIT_MS);
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
      return { id: saved.id, status: "received" as const };
    },

    async drain(): Promise<void> {
      await Promise.allSettled([...pending]);
    },

    // ---- admin ----
    async listOpenings(query: { page: number; pageSize: number }) {
      const page = parsePagination(query);
      const { rows, total } = await repo.listOpenings(page.skip, page.take);
      return { items: rows.map(toAdminOpening), meta: buildMeta(page, total) };
    },

    async getOpening(id: string) {
      const row = await repo.findOpening(id);
      if (!row) throw notFound("Opening not found");
      return toAdminOpening(row);
    },

    async createOpening(
      input: {
        title: string;
        location: string;
        type: string;
        description: string;
        isActive: boolean;
      },
      actor: AuditActor,
    ) {
      const data = {
        title: sanitizeText(input.title),
        location: sanitizeText(input.location),
        type: sanitizeText(input.type),
        description: sanitizeText(input.description, { multiline: true }),
        isActive: input.isActive,
      };
      if (!data.title || !data.location || !data.type || !data.description) {
        throw validationError("Fields must not be empty after cleaning");
      }
      const created = await repo.createOpening(data);
      invalidate();
      await audit.record({
        actor,
        action: "opening.create",
        entity: "CareerOpening",
        entityId: created.id,
        diff: data,
      });
      return toAdminOpening(created);
    },

    async updateOpening(
      id: string,
      input: Partial<{
        title: string;
        location: string;
        type: string;
        description: string;
        isActive: boolean;
      }>,
      actor: AuditActor,
    ) {
      const before = await repo.findOpening(id);
      if (!before) throw notFound("Opening not found");
      const data: Partial<typeof input> = {};
      if (input.title !== undefined) data.title = sanitizeText(input.title);
      if (input.location !== undefined) data.location = sanitizeText(input.location);
      if (input.type !== undefined) data.type = sanitizeText(input.type);
      if (input.description !== undefined) {
        data.description = sanitizeText(input.description, { multiline: true });
      }
      if (input.isActive !== undefined) data.isActive = input.isActive;
      if (Object.values(data).some((v) => v === "")) {
        throw validationError("Fields must not be empty after cleaning");
      }
      const updated = await repo.updateOpening(id, data);
      invalidate();
      await audit.record({
        actor,
        action: "opening.update",
        entity: "CareerOpening",
        entityId: id,
        diff: diffFields(before, updated, ["title", "location", "type", "description", "isActive"]),
      });
      return toAdminOpening(updated);
    },

    async deleteOpening(id: string, actor: AuditActor) {
      const before = await repo.findOpening(id);
      if (!before) throw notFound("Opening not found");
      await repo.deleteOpening(id);
      invalidate();
      await audit.record({
        actor,
        action: "opening.delete",
        entity: "CareerOpening",
        entityId: id,
        diff: { title: before.title },
      });
      return { id };
    },

    async listInterests(query: { page: number; pageSize: number }) {
      const page = parsePagination(query);
      const { rows, total } = await repo.listInterests(page.skip, page.take);
      return {
        items: rows.map((r) => ({
          id: r.id,
          openingId: r.openingId,
          openingTitle: r.opening?.title ?? null,
          name: r.name,
          email: r.email,
          roleInterest: r.roleInterest,
          message: r.message,
          resumeUrl: r.resumeUrl,
          createdAt: r.createdAt.toISOString(),
        })),
        meta: buildMeta(page, total),
      };
    },

    async exportInterestsCsv(): Promise<string> {
      const rows = await repo.exportInterests(EXPORT_ROW_CAP);
      return toCsv(
        ["id", "createdAt", "name", "email", "roleInterest", "opening", "resumeUrl", "message"],
        rows.map((r) => [
          r.id,
          r.createdAt.toISOString(),
          r.name,
          r.email,
          r.roleInterest,
          r.opening?.title ?? "",
          r.resumeUrl ?? "",
          r.message,
        ]),
      );
    },
  };
}
export type CareersService = ReturnType<typeof createCareersService>;
