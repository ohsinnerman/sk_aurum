import { describe, expect, it } from "vitest";
import { careerInterestSchema, enquirySchema } from "./schemas";

const validEnquiry = {
  name: "Asha Rao",
  email: "asha@example.com",
  message: "I would like to know more about your products.",
  consentAck: false,
  website: "",
  startedAt: 1_700_000_000_000,
};

describe("enquirySchema", () => {
  it("accepts a minimal valid enquiry", () => {
    expect(enquirySchema.safeParse(validEnquiry).success).toBe(true);
  });
  it("accepts optional phone and category", () => {
    const r = enquirySchema.safeParse({
      ...validEnquiry,
      phone: "+91 (938) 065-8749",
      categorySlug: "electronics",
    });
    expect(r.success).toBe(true);
  });
  it.each([
    ["short name", { name: "A" }],
    ["bad email", { email: "nope" }],
    ["short message", { message: "too short" }],
    ["long message", { message: "x".repeat(2001) }],
    ["bad phone", { phone: "abc" }],
    ["short phone", { phone: "12345" }],
    ["filled honeypot", { website: "spam" }],
    ["missing startedAt", { startedAt: undefined }],
  ])("rejects %s", (_label, patch) => {
    expect(enquirySchema.safeParse({ ...validEnquiry, ...patch }).success).toBe(false);
  });
  it("trims whitespace", () => {
    const r = enquirySchema.parse({ ...validEnquiry, name: "  Asha  " });
    expect(r.name).toBe("Asha");
  });
});

describe("careerInterestSchema", () => {
  const valid = {
    name: "Ravi Kumar",
    email: "ravi@example.com",
    roleInterest: "Operations",
    message: "I am interested in joining the team.",
    website: "",
    startedAt: 1,
  };
  it("accepts valid input with an https resume link", () => {
    expect(
      careerInterestSchema.safeParse({ ...valid, resumeUrl: "https://example.com/cv.pdf" }).success,
    ).toBe(true);
  });
  it.each([
    ["http resume link", { resumeUrl: "http://example.com/cv.pdf" }],
    ["not a url", { resumeUrl: "cv" }],
    ["short role", { roleInterest: "A" }],
    ["long role", { roleInterest: "x".repeat(121) }],
    ["honeypot", { website: "x" }],
  ])("rejects %s", (_l, patch) => {
    expect(careerInterestSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});
