import { fileURLToPath } from "node:url";
import type { ZodType } from "zod";
import { describe, expect, it } from "vitest";
import { careerInterestBody } from "../../src/modules/careers/careers.schemas.js";
import { enquiryBody } from "../../src/modules/enquiries/enquiries.schemas.js";

// The frontend file is imported by absolute path at runtime instead of statically. A static import
// would pull frontend/ into this package's TypeScript program (different module settings and
// rootDir), which is why the schemas are typed structurally here.
const FRONTEND_SCHEMAS = fileURLToPath(
  new URL("../../../frontend/src/lib/schemas.ts", import.meta.url),
);
const frontend = (await import(/* @vite-ignore */ FRONTEND_SCHEMAS)) as {
  enquirySchema: ZodType;
  careerInterestSchema: ZodType;
};
const { enquirySchema, careerInterestSchema } = frontend;

/**
 * The frontend forms and the API must accept and reject exactly the same payloads
 * (docs/API_CONTRACT.md). One table per body; each row runs through both schemas.
 */
const enquiryOk = {
  name: "Asha Rao",
  email: "asha@example.com",
  phone: "+91 98765 43210",
  categorySlug: "electronics",
  message: "I would like to know more about electronics.",
  consentAck: true,
  website: "",
  startedAt: 1_700_000_000_000,
};

const enquiryRows: Array<[string, Record<string, unknown>, boolean]> = [
  ["valid", {}, true],
  ["no phone", { phone: undefined }, true],
  ["no category", { categorySlug: undefined }, true],
  ["consent false", { consentAck: false }, true],
  ["name trimmed to 2 chars", { name: "  Jo  " }, true],
  ["name 100 chars", { name: "a".repeat(100) }, true],
  ["name 101 chars", { name: "a".repeat(101) }, false],
  ["name 1 char", { name: "A" }, false],
  ["name blank", { name: "   " }, false],
  ["email missing @", { email: "asha.example.com" }, false],
  ["email without TLD", { email: "asha@localhost" }, false],
  ["email with spaces trimmed", { email: "  asha@example.com " }, true],
  ["email over 254 chars", { email: `${"a".repeat(250)}@example.com` }, false],
  ["phone digits only", { phone: "9876543210" }, true],
  ["phone with brackets", { phone: "(080) 1234-5678" }, true],
  ["phone too short", { phone: "12345" }, false],
  ["phone too long", { phone: "1".repeat(21) }, false],
  ["phone with letters", { phone: "98765abcde" }, false],
  ["phone empty string", { phone: "" }, false],
  ["category slug empty", { categorySlug: "" }, false],
  ["message 10 chars", { message: "1234567890" }, true],
  ["message 9 chars", { message: "123456789" }, false],
  ["message 2000 chars", { message: "m".repeat(2000) }, true],
  ["message 2001 chars", { message: "m".repeat(2001) }, false],
  ["message trimmed below 10", { message: "   short   " }, false],
  ["consentAck string", { consentAck: "true" }, false],
  ["consentAck missing", { consentAck: undefined }, false],
  ["startedAt 0", { startedAt: 0 }, true],
  ["startedAt negative", { startedAt: -1 }, false],
  ["startedAt float", { startedAt: 1.5 }, false],
  ["startedAt string", { startedAt: "1700000000000" }, false],
  ["startedAt missing", { startedAt: undefined }, false],
  ["website missing", { website: undefined }, false],
  ["extra unknown key", { extra: "ignored" }, true],
];

const careerOk = {
  name: "Ravi Kumar",
  email: "ravi@example.com",
  roleInterest: "Sales executive",
  message: "I would like to be part of the journey.",
  resumeUrl: "https://example.com/cv.pdf",
  openingId: "opening-1",
  website: "",
  startedAt: 1_700_000_000_000,
};

const careerRows: Array<[string, Record<string, unknown>, boolean]> = [
  ["valid", {}, true],
  ["no resume", { resumeUrl: undefined }, true],
  ["no opening", { openingId: undefined }, true],
  ["resume http", { resumeUrl: "http://example.com/cv.pdf" }, false],
  ["resume javascript", { resumeUrl: "javascript:alert(1)" }, false],
  ["resume not a url", { resumeUrl: "my cv" }, false],
  ["resume ftp", { resumeUrl: "ftp://example.com/cv" }, false],
  ["resume empty", { resumeUrl: "" }, false],
  ["role 2 chars", { roleInterest: "QA" }, true],
  ["role 1 char", { roleInterest: "Q" }, false],
  ["role 120 chars", { roleInterest: "r".repeat(120) }, true],
  ["role 121 chars", { roleInterest: "r".repeat(121) }, false],
  ["name 1 char", { name: "A" }, false],
  ["name 101 chars", { name: "a".repeat(101) }, false],
  ["email invalid", { email: "nope" }, false],
  ["message 9 chars", { message: "123456789" }, false],
  ["message 10 chars", { message: "1234567890" }, true],
  ["message 2001 chars", { message: "m".repeat(2001) }, false],
  ["openingId empty", { openingId: "" }, false],
  ["startedAt negative", { startedAt: -10 }, false],
  ["website missing", { website: undefined }, false],
];

const merge = (base: Record<string, unknown>, over: Record<string, unknown>) => ({
  ...base,
  ...over,
});

describe("enquiry body: frontend zod schema and backend schema agree", () => {
  it.each(enquiryRows)("%s", (_label, over, accepted) => {
    const payload = merge(enquiryOk, over);
    const front = enquirySchema.safeParse(payload);
    const back = enquiryBody.safeParse(payload);
    expect(front.success, "frontend").toBe(accepted);
    expect(back.success, "backend").toBe(accepted);
  });

  it("normalises accepted values the same way (trim)", () => {
    const payload = merge(enquiryOk, {
      name: "  Jo  ",
      email: " a@b.co ",
      message: "  1234567890  ",
    });
    const front = enquirySchema.parse(payload) as { name: string; email: string; message: string };
    const back = enquiryBody.parse(payload);
    expect({ name: back.name, email: back.email, message: back.message }).toEqual({
      name: front.name,
      email: front.email,
      message: front.message,
    });
  });

  it("documents the one intentional difference: a filled honeypot", () => {
    // The frontend never lets a human fill it in (max 0). The API must still ACCEPT such a request
    // so the bot gets a normal-looking 201 and the submission is silently discarded.
    const payload = merge(enquiryOk, { website: "http://spam.example" });
    expect(enquirySchema.safeParse(payload).success).toBe(false);
    expect(enquiryBody.safeParse(payload).success).toBe(true);
  });
});

describe("career interest body: frontend zod schema and backend schema agree", () => {
  it.each(careerRows)("%s", (_label, over, accepted) => {
    const payload = merge(careerOk, over);
    expect(careerInterestSchema.safeParse(payload).success, "frontend").toBe(accepted);
    expect(careerInterestBody.safeParse(payload).success, "backend").toBe(accepted);
  });

  it("documents the one intentional difference: a filled honeypot", () => {
    const payload = merge(careerOk, { website: "http://spam.example" });
    expect(careerInterestSchema.safeParse(payload).success).toBe(false);
    expect(careerInterestBody.safeParse(payload).success).toBe(true);
  });
});
