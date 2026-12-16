import { escapeHtml } from "../../lib/antispam.js";
import type { MailMessage } from "../../lib/mailer/types.js";

export interface EnquiryMailData {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  categoryName: string | null;
  message: string;
  receivedAt: Date;
}

/** Owner notification: plain text plus a simple HTML version with every value escaped. */
export function buildOwnerNotification(to: string, d: EnquiryMailData): MailMessage {
  const rows: Array<[string, string]> = [
    ["Name", d.name],
    ["Email", d.email],
    ["Phone", d.phone ?? "Not given"],
    ["Category", d.categoryName ?? "Not given"],
    ["Received", d.receivedAt.toISOString()],
  ];
  const text = [
    "A new enquiry arrived through the SK AURUM website.",
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    "Message:",
    d.message,
    "",
    `Enquiry id: ${d.id}`,
  ].join("\n");
  const html =
    `<p>A new enquiry arrived through the SK AURUM website.</p>` +
    `<table cellpadding="4">${rows
      .map(([k, v]) => `<tr><th align="left">${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`)
      .join("")}</table>` +
    `<p><strong>Message</strong></p>` +
    `<p style="white-space:pre-wrap">${escapeHtml(d.message)}</p>` +
    `<p style="color:#666">Enquiry id: ${escapeHtml(d.id)}</p>`;
  return { to, subject: `New enquiry from ${d.name}`, text, html };
}

/** Polite acknowledgement to the sender (only when they ticked the consent box). */
export function buildAcknowledgement(d: EnquiryMailData): MailMessage {
  const text = [
    `Dear ${d.name},`,
    "",
    "Thank you for getting in touch with SK AURUM. We have received your enquiry and will read it with care.",
    "",
    "For your records, this is the message you sent us:",
    d.message,
    "",
    "Warm regards,",
    "SK AURUM",
  ].join("\n");
  const html =
    `<p>Dear ${escapeHtml(d.name)},</p>` +
    `<p>Thank you for getting in touch with SK AURUM. We have received your enquiry and will read it with care.</p>` +
    `<p>For your records, this is the message you sent us:</p>` +
    `<blockquote style="white-space:pre-wrap">${escapeHtml(d.message)}</blockquote>` +
    `<p>Warm regards,<br>SK AURUM</p>`;
  return { to: d.email, subject: "We have received your enquiry | SK AURUM", text, html };
}
