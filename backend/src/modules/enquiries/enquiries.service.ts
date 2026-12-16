import type { FastifyBaseLogger } from "fastify";
import type { Env } from "../../config/env.js";
import type { Enquiry, Prisma } from "../../generated/prisma/client.js";
import { fingerprint, looksLikeBot } from "../../lib/antispam.js";
import type { Clock } from "../../lib/clock.js";
import { toCsv } from "../../lib/csv.js";
import { conflict, notFound, validationError } from "../../lib/errors.js";
import { hashIp } from "../../lib/hash.js";
import { keepAlive } from "../../lib/background.js";
import { fakeId } from "../../lib/ids.js";
import type { Mailer } from "../../lib/mailer/types.js";
import { buildMeta, parsePagination } from "../../lib/pagination.js";
import { isUniqueViolation } from "../../lib/prisma-errors.js";
import { sanitizeText } from "../../lib/sanitize.js";
import type { AuditActor, AuditService } from "../audit/audit.service.js";
import {
  buildAcknowledgement,
  buildOwnerNotification,
  type EnquiryMailData,
} from "./enquiries.email.js";
import type { EnquiriesRepository } from "./enquiries.repository.js";
import type { EnquiryBody } from "./enquiries.schemas.js";

export const IDEMPOTENCY_SCOPE = "enquiry";
export const IDEMPOTENCY_TTL_MS = 24 * 3_600_000;
/** How long a request waits for mail before answering anyway (delivery then continues). */
export const DEFAULT_MAIL_WAIT_MS = 3000;
export const EXPORT_ROW_CAP = 10_000;

export interface EnquiriesServiceDeps {
  repo: EnquiriesRepository;
  mailer: Mailer;
  clock: Clock;
  env: Env;
  audit: AuditService;
  log: Pick<FastifyBaseLogger, "error" | "warn">;
  mailWaitMs?: number;
}

export interface SubmitContext {
  ip: string;
  userAgent: string | null;
  idempotencyKey?: string;
}

type EnquiryWithCategory = Enquiry & { category: { name: string } | null };

interface StoredResponse {
  fingerprint: string;
  response: { id: string; status: "received" };
}

function toAdminEnquiry(e: EnquiryWithCategory) {
  return {
    id: e.id,
    name: e.name,
    email: e.email,
    phone: e.phone,
    categoryId: e.categoryId,
    categoryName: e.category?.name ?? null,
    message: e.message,
    source: e.source,
    status: e.status,
    consentAck: e.consentAck,
    emailFailed: e.emailFailed,
    emailAttempts: e.emailAttempts,
    createdAt: e.createdAt.toISOString(),
  };
}

function filterWhere(query: { status?: string; q?: string }): Prisma.EnquiryWhereInput {
  return {
    ...(query.status ? { status: query.status as Prisma.EnquiryWhereInput["status"] } : {}),
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" } },
            { email: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
}

export function createEnquiriesService(deps: EnquiriesServiceDeps) {
  const { repo, mailer, clock, env, audit, log } = deps;
  const mailWaitMs = deps.mailWaitMs ?? DEFAULT_MAIL_WAIT_MS;
  const pending = new Set<Promise<void>>();

  async function ownerAddress(): Promise<string> {
    return (await repo.notifyEmail()) || env.OWNER_NOTIFY_EMAIL;
  }

  /** Sends the owner notification and records the attempt. Never rejects. */
  async function notifyOwner(data: EnquiryMailData): Promise<boolean> {
    let failed = false;
    try {
      await mailer.send(buildOwnerNotification(await ownerAddress(), data));
    } catch (err) {
      failed = true;
      log.error({ err, enquiryId: data.id }, "owner notification failed; enquiry kept for retry");
    }
    try {
      await repo.recordMailAttempt(data.id, failed);
    } catch (err) {
      log.error({ err, enquiryId: data.id }, "could not record mail attempt");
    }
    return !failed;
  }

  async function acknowledge(data: EnquiryMailData): Promise<void> {
    try {
      await mailer.send(buildAcknowledgement(data));
    } catch (err) {
      log.warn({ err, enquiryId: data.id }, "acknowledgement email failed");
    }
  }

  /** Waits up to mailWaitMs; slower delivery carries on in the background (tracked for shutdown). */
  async function deliver(data: EnquiryMailData, consentAck: boolean): Promise<void> {
    const work = Promise.all([notifyOwner(data), consentAck ? acknowledge(data) : undefined]).then(
      () => undefined,
    );
    pending.add(work);
    void work.finally(() => pending.delete(work));
    keepAlive(work);
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, mailWaitMs);
    });
    try {
      await Promise.race([work, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  function replayOrConflict(
    record: { scope: string; responseJson: unknown; createdAt: Date },
    fp: string,
  ): StoredResponse["response"] | "expired" {
    if (clock().getTime() - record.createdAt.getTime() >= IDEMPOTENCY_TTL_MS) return "expired";
    const stored = record.responseJson as StoredResponse;
    if (record.scope !== IDEMPOTENCY_SCOPE || stored.fingerprint !== fp) {
      throw conflict("This Idempotency-Key was already used with a different request");
    }
    return stored.response;
  }

  return {
    async submit(body: EnquiryBody, ctx: SubmitContext) {
      const now = clock();
      if (looksLikeBot(body, now)) return { id: fakeId(), status: "received" as const };

      const key = ctx.idempotencyKey;
      const fp = fingerprint(body);
      if (key) {
        const existing = await repo.findIdempotency(key);
        if (existing) {
          const replay = replayOrConflict(existing, fp);
          if (replay !== "expired") return replay;
          await repo.deleteIdempotency(key);
        }
      }

      const name = sanitizeText(body.name);
      const message = sanitizeText(body.message, { multiline: true });
      const phone = body.phone ? sanitizeText(body.phone) : null;
      const problems: Array<{ field: string; message: string }> = [];
      if (name.length < 2) problems.push({ field: "name", message: "Enter your name" });
      if (message.length < 10) problems.push({ field: "message", message: "Message is too short" });
      if (problems.length > 0) throw validationError("Request validation failed", problems);

      let categoryId: string | null = null;
      let categoryName: string | null = null;
      if (body.categorySlug) {
        const category = await repo.findPublishedCategory(body.categorySlug);
        if (!category) {
          throw validationError("Request validation failed", [
            { field: "categorySlug", message: "Unknown category" },
          ]);
        }
        categoryId = category.id;
        categoryName = category.name;
      }

      const response = { id: "", status: "received" as const };
      let enquiry;
      try {
        enquiry = await repo.createEnquiry(
          {
            name,
            email: body.email.toLowerCase(),
            phone,
            categoryId,
            message,
            consentAck: body.consentAck,
            ipHash: hashIp(ctx.ip, env.IP_HASH_SALT),
            userAgent: ctx.userAgent ? sanitizeText(ctx.userAgent).slice(0, 255) : null,
          },
          key
            ? (id) => ({
                key,
                scope: IDEMPOTENCY_SCOPE,
                responseJson: { fingerprint: fp, response: { ...response, id } },
              })
            : undefined,
        );
      } catch (err) {
        if (key && isUniqueViolation(err)) {
          // A concurrent request with the same key won the race.
          const winner = await repo.findIdempotency(key);
          if (winner) {
            const replay = replayOrConflict(winner, fp);
            if (replay !== "expired") return replay;
          }
        }
        throw err;
      }

      await deliver(
        {
          id: enquiry.id,
          name,
          email: enquiry.email,
          phone,
          categoryName,
          message,
          receivedAt: enquiry.createdAt,
        },
        body.consentAck,
      );
      return { id: enquiry.id, status: "received" as const };
    },

    /** Resolves when background mail deliveries finish (or the timeout passes). Used on shutdown. */
    async drain(timeoutMs = 5000): Promise<void> {
      if (pending.size === 0) return;
      let timer: NodeJS.Timeout | undefined;
      const timeout = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, timeoutMs);
      });
      try {
        await Promise.race([Promise.allSettled([...pending]), timeout]);
      } finally {
        clearTimeout(timer);
      }
    },

    // ---- admin ----
    async list(query: { page: number; pageSize: number; status?: string; q?: string }) {
      const page = parsePagination(query);
      const { rows, total } = await repo.list(filterWhere(query), page.skip, page.take);
      return { items: rows.map(toAdminEnquiry), meta: buildMeta(page, total) };
    },

    async updateStatus(
      id: string,
      status: "NEW" | "READ" | "REPLIED" | "ARCHIVED",
      actor: AuditActor,
    ) {
      const before = await repo.findById(id);
      if (!before) throw notFound("Enquiry not found");
      const updated = await repo.updateStatus(id, status);
      await audit.record({
        actor,
        action: "enquiry.status",
        entity: "Enquiry",
        entityId: id,
        diff: { status: { from: before.status, to: status } },
      });
      return toAdminEnquiry(updated);
    },

    async exportCsv(query: { status?: string; q?: string }): Promise<string> {
      const rows = await repo.listForExport(filterWhere(query), EXPORT_ROW_CAP);
      return toCsv(
        [
          "id",
          "createdAt",
          "name",
          "email",
          "phone",
          "category",
          "message",
          "status",
          "source",
          "consentAck",
          "emailFailed",
        ],
        rows.map((e) => [
          e.id,
          e.createdAt.toISOString(),
          e.name,
          e.email,
          e.phone,
          e.category?.name ?? "",
          e.message,
          e.status,
          e.source,
          e.consentAck,
          e.emailFailed,
        ]),
      );
    },

    /** Privacy request: removes every enquiry and careers interest for an email address. */
    async deleteByEmail(email: string, actor: AuditActor) {
      const counts = await repo.deleteByEmail(email);
      await audit.record({
        actor,
        action: "privacy.delete-by-email",
        entity: "Enquiry",
        // The address itself is personal data: only counts are logged.
        diff: { enquiriesDeleted: counts.enquiries, careerInterestsDeleted: counts.interests },
      });
      return { enquiriesDeleted: counts.enquiries, careerInterestsDeleted: counts.interests };
    },

    /** Resends owner notifications that failed earlier. */
    async retryFailedEmails(actor: AuditActor) {
      const rows = await repo.listEmailFailed(100);
      let succeeded = 0;
      for (const e of rows) {
        const ok = await notifyOwner({
          id: e.id,
          name: e.name,
          email: e.email,
          phone: e.phone,
          categoryName: e.category?.name ?? null,
          message: e.message,
          receivedAt: e.createdAt,
        });
        if (ok) succeeded += 1;
      }
      await audit.record({
        actor,
        action: "enquiry.retry-email",
        entity: "Enquiry",
        diff: { attempted: rows.length, succeeded },
      });
      return { attempted: rows.length, succeeded, failed: rows.length - succeeded };
    },
  };
}
export type EnquiriesService = ReturnType<typeof createEnquiriesService>;
