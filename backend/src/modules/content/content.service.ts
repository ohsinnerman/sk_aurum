import { CONTENT_KEYS, isKnownContentKey } from "./content.keys.js";
import { notFound, unavailable, validationError } from "../../lib/errors.js";
import type { AuditActor, AuditService } from "../audit/audit.service.js";
import { toSiteSettings } from "./content.mapper.js";
import type { ContentRepository } from "./content.repository.js";
import type { ContentBlock } from "../../generated/prisma/client.js";

const KEY_ORDER = Object.keys(CONTENT_KEYS);

function toAdminBlock(row: ContentBlock) {
  const spec = CONTENT_KEYS[row.key];
  return {
    key: row.key,
    kind: spec?.kind ?? ("text" as const),
    value: row.value,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function createContentService(
  repo: ContentRepository,
  audit: AuditService,
  invalidate: () => void,
) {
  return {
    async getPublic() {
      const [blocks, settings] = await Promise.all([repo.listBlocks(), repo.getSettings()]);
      if (!settings) throw unavailable("Site settings are not initialised. Run the database seed.");
      const ordered = [...blocks].sort((a, b) => {
        const ia = KEY_ORDER.indexOf(a.key);
        const ib = KEY_ORDER.indexOf(b.key);
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib) || a.key.localeCompare(b.key);
      });
      return {
        blocks: Object.fromEntries(ordered.map((b) => [b.key, b.value])),
        settings: toSiteSettings(settings),
        publishedAt: settings.lastPublishedAt?.toISOString() ?? null,
      };
    },

    async listAdmin() {
      const rows = await repo.listBlocks();
      return rows
        .filter((r) => isKnownContentKey(r.key))
        .sort((a, b) => KEY_ORDER.indexOf(a.key) - KEY_ORDER.indexOf(b.key))
        .map(toAdminBlock);
    },

    async getAdmin(key: string) {
      if (!isKnownContentKey(key)) throw notFound("Unknown content key");
      const row = await repo.getBlock(key);
      if (!row) throw notFound("Content block has not been created yet");
      return toAdminBlock(row);
    },

    async update(key: string, rawValue: unknown, actor: AuditActor) {
      const spec = CONTENT_KEYS[key];
      if (!spec || !isKnownContentKey(key)) throw notFound("Unknown content key");
      const parsed = spec.schema.safeParse(rawValue);
      if (!parsed.success) {
        throw validationError(
          `Value does not match the expected ${spec.kind} format`,
          parsed.error.issues.map((i) => ({
            field: ["value", ...i.path].join("."),
            message: i.message,
          })),
        );
      }
      const before = await repo.getBlock(key);
      const row = await repo.upsertBlock(key, parsed.data, actor.id);
      invalidate();
      await audit.record({
        actor,
        action: "content.update",
        entity: "ContentBlock",
        entityId: key,
        diff: { value: { from: before?.value ?? null, to: row.value } },
      });
      return toAdminBlock(row);
    },
  };
}
export type ContentService = ReturnType<typeof createContentService>;
