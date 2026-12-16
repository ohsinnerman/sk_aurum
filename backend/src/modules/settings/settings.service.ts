import { notFound } from "../../lib/errors.js";
import { diffFields } from "../../lib/diff.js";
import { sanitizeText } from "../../lib/sanitize.js";
import type { AuditActor, AuditService } from "../audit/audit.service.js";
import { toSiteSettings } from "../content/content.mapper.js";
import type { SettingsRepository } from "./settings.repository.js";
import type { z } from "zod";
import type { updateSettingsBody } from "./settings.schemas.js";

export function createSettingsService(
  repo: SettingsRepository,
  audit: AuditService,
  invalidate: () => void,
) {
  return {
    async get() {
      const row = await repo.get();
      if (!row) throw notFound("Settings have not been created yet");
      return toSiteSettings(row);
    },

    async update(input: z.infer<typeof updateSettingsBody>, actor: AuditActor) {
      const before = await repo.get();
      const row = await repo.upsert({
        phone: sanitizeText(input.phone),
        email: input.email,
        whatsappNumber: input.whatsappNumber,
        socialInstagram: input.social.instagram,
        socialFacebook: input.social.facebook,
        socialYoutube: input.social.youtube,
        socialLinkedin: input.social.linkedin,
        socialX: input.social.x,
        companySuffix: sanitizeText(input.companySuffix),
        analyticsEnabled: input.analyticsEnabled,
      });
      invalidate();
      const after = toSiteSettings(row);
      const prev = before ? toSiteSettings(before) : null;
      await audit.record({
        actor,
        action: "settings.update",
        entity: "SiteSetting",
        entityId: row.id,
        diff: prev
          ? diffFields(prev, after, [
              "phone",
              "email",
              "whatsappNumber",
              "social",
              "companySuffix",
              "analyticsEnabled",
            ])
          : after,
      });
      return after;
    },
  };
}
export type SettingsService = ReturnType<typeof createSettingsService>;
