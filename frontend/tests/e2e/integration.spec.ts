import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { PRELOADER_SEEN_KEY } from "./routes";

/**
 * Real-API integration: the public forms post to the real backend (port 4000) and the rows are checked in Postgres.
 * Run with `playwright test -c playwright.admin.config.ts` (MAIL_PROVIDER=console, so no mail leaves the machine).
 */
test.skip(!process.env.ADMIN_E2E, "Needs the real API: use playwright.admin.config.ts");

const DB = process.env.DATABASE_URL ?? "postgresql://postgres@localhost:5432/skaurum";
const unique = randomBytes(4).toString("hex");
const ENQUIRY_EMAIL = `e2e-enquiry-${unique}@example.com`;
const CAREER_EMAIL = `e2e-career-${unique}@example.com`;

/** Runs one SQL statement and returns the unaligned, tuples-only output. */
/** The API silently drops forms submitted less than 3 seconds after render (anti-spam), so fill like a person. */
const HUMAN_PAUSE_MS = 3_300;

function psql(sql: string): string {
  return execFileSync("psql", [DB, "-At", "-c", sql], { encoding: "utf8" }).trim();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => {
    window.sessionStorage.setItem(key, "1");
  }, PRELOADER_SEEN_KEY);
});

test.afterAll(() => {
  psql(`DELETE FROM "Enquiry" WHERE email = '${ENQUIRY_EMAIL}'`);
  psql(`DELETE FROM "CareerInterest" WHERE email = '${CAREER_EMAIL}'`);
});

test("the contact form stores a real enquiry and the console mailer does not fail", async ({
  page,
}) => {
  await page.goto("/contact?category=electronics");
  await page.waitForTimeout(HUMAN_PAUSE_MS);
  await page.getByLabel(/^Name/).fill("E2E Integration");
  await page.locator("#enquiry-email").fill(ENQUIRY_EMAIL);
  await page.locator("#enquiry-message").fill("Integration test enquiry. Please ignore.");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /send enquiry/i }).click();
  await expect(page.getByText(/your enquiry is on its way/i)).toBeVisible();

  // The acknowledgement mail is sent after the response, so give the row a moment to settle.
  await expect
    .poll(
      () =>
        psql(
          `SELECT "emailFailed" || '|' || "consentAck" || '|' || COALESCE(c.slug, '') FROM "Enquiry" e LEFT JOIN "Category" c ON c.id = e."categoryId" WHERE e.email = '${ENQUIRY_EMAIL}'`,
        ),
      { timeout: 10_000 },
    )
    .toBe("false|true|electronics");
  expect(psql(`SELECT count(*) FROM "Enquiry" WHERE email = '${ENQUIRY_EMAIL}'`)).toBe("1");
});

test("the careers interest form stores a real submission", async ({ page }) => {
  await page.goto("/careers");
  await page.waitForTimeout(HUMAN_PAUSE_MS);
  await page.locator("#interest-name").fill("E2E Integration");
  await page.locator("#interest-email").fill(CAREER_EMAIL);
  await page.locator("#interest-role").fill("Operations");
  await page.locator("#interest-message").fill("Integration test interest. Please ignore.");
  await page.getByRole("button", { name: /send my interest/i }).click();
  await expect(page.getByText(/we have your details/i)).toBeVisible();
  expect(psql(`SELECT "roleInterest" FROM "CareerInterest" WHERE email = '${CAREER_EMAIL}'`)).toBe(
    "Operations",
  );
});
