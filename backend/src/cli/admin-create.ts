// Creates the first OWNER account. No default credentials are ever shipped.
//
//   pnpm --filter backend admin:create                      prompts for email and password
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm --filter backend admin:create   (CI)
//   pnpm --filter backend admin:create --reset-password     replace an existing password
// This works on the local SQLite database. For Cloudflare D1 use `pnpm --filter backend d1:admin` (src/cli/d1.ts).
import { createNodePrisma } from "../db/node.js";
import { AdminAccountError, createAdminAccount } from "../lib/admin-account.js";
import { askCredentials } from "./prompt.js";

try {
  process.loadEnvFile(".env");
} catch {
  // No .env file.
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL ?? "file:./data/dev.db";
  const resetPassword = process.argv.includes("--reset-password");

  const { email, password } = await askCredentials();

  const prisma = createNodePrisma(url);
  try {
    const result = await createAdminAccount(prisma, { email, password, resetPassword });
    console.log(
      result.action === "created"
        ? `Created OWNER account for ${result.email}.`
        : `Password reset for ${result.email}. Existing sessions were signed out.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof AdminAccountError ? err.message : err);
  process.exit(1);
});
