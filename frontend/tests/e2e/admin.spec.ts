import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { deflateSync } from "node:zlib";

/**
 * Admin flow against the real backend: login, edit the hero tagline, upload a PNG with alt text, publish, log out.
 * Run with `playwright test -c playwright.admin.config.ts` (it starts the backend and sets ADMIN_E2E).
 */
test.skip(!process.env.ADMIN_E2E, "Needs the real API: use playwright.admin.config.ts");

const root = resolve(__dirname, "../../..");
const DB = process.env.DATABASE_URL ?? "postgresql://postgres@localhost:5432/skaurum";
const unique = randomBytes(4).toString("hex");
const EMAIL = `e2e-${unique}@example.com`;
const PASSWORD = `E2e-${randomBytes(6).toString("hex")}-Aa1!`;

// A valid 64x48 gold PNG, generated in the test (no fixture file).
function makePng(): Buffer {
  const w = 64;
  const h = 48;
  const row = Buffer.concat([
    Buffer.from([0]),
    Buffer.concat(Array.from({ length: w }, () => Buffer.from([212, 175, 55]))),
  ]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b: Buffer) => {
    let c = 0xffffffff;
    for (const x of b) c = crcTable[(c ^ x) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

test.beforeAll(() => {
  execFileSync("pnpm", ["--filter", "backend", "admin:create"], {
    cwd: root,
    env: { ...process.env, ADMIN_EMAIL: EMAIL, ADMIN_PASSWORD: PASSWORD },
    stdio: "pipe",
  });
});

test.afterAll(() => {
  // Refresh tokens cascade. Audit rows keep the e-mail text only.
  execFileSync("psql", [DB, "-c", `DELETE FROM "AdminUser" WHERE email = '${EMAIL}'`], {
    stdio: "pipe",
  });
});

test("login, edit tagline, upload image, publish, log out", async ({ page }) => {
  // Unauthenticated visitors are sent to the login page.
  await page.goto("/admin/content");
  await expect(page).toHaveURL(/\/admin\/login$/);

  await page.getByLabel("Email address").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Draft only. To be reviewed by a qualified lawyer")).toBeVisible();

  // Edit the home hero tagline.
  await page.getByRole("link", { name: "Content", exact: true }).first().click();
  await page.getByRole("button", { name: "Hero tagline" }).click();
  const field = page.getByRole("textbox", { name: "Hero tagline" });
  const original = await field.inputValue();
  const edited = `${original} (e2e ${unique})`;
  await field.fill(edited);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Hero tagline saved/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Hero tagline" })).toHaveValue(edited);

  // Upload a PNG: alt text is required first.
  await page.getByRole("link", { name: "Media", exact: true }).first().click();
  await page
    .getByLabel("Photograph file")
    .setInputFiles({ name: "e2e.png", mimeType: "image/png", buffer: makePng() });
  await page.getByRole("button", { name: "Upload photograph" }).click();
  await expect(page.getByText(/Alt text is required/)).toBeVisible();
  const alt = `E2E gold square ${unique}`;
  await page.getByLabel(/Alt text \(describe/).fill(alt);
  await page.getByRole("button", { name: "Upload photograph" }).click();
  await expect(page.getByText("Photograph uploaded")).toBeVisible();
  await expect(page.getByRole("img", { name: alt })).toBeVisible();

  // Publish.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    page.getByText(/^Published$|Saved, but the website could not be refreshed/),
  ).toBeVisible();
  await expect(page.getByText("The website now shows your latest changes.")).toBeVisible();

  // Clean up: delete the photograph and restore the tagline.
  await page.getByRole("button", { name: `Delete photograph ${alt}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete photograph" }).click();
  await expect(page.getByRole("img", { name: alt })).toHaveCount(0);
  await page.getByRole("link", { name: "Content", exact: true }).first().click();
  await page.getByRole("button", { name: "Hero tagline" }).click();
  await page.getByRole("textbox", { name: "Hero tagline" }).fill(original);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Hero tagline saved/)).toBeVisible();

  // Log out.
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
});
