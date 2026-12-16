import type { SiteSetting } from "../../generated/prisma/client.js";

export function toSiteSettings(row: SiteSetting) {
  return {
    brandName: "SK AURUM" as const,
    companySuffix: row.companySuffix,
    phone: row.phone,
    email: row.email,
    whatsappNumber: row.whatsappNumber,
    social: {
      instagram: row.socialInstagram,
      facebook: row.socialFacebook,
      youtube: row.socialYoutube,
      linkedin: row.socialLinkedin,
      x: row.socialX,
    },
    analyticsEnabled: row.analyticsEnabled,
  };
}
