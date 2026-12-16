// Creates the first OWNER account. No default credentials are ever shipped.
//
//   pnpm --filter backend admin:create                      prompts for email and password
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm --filter backend admin:create   (CI)
//   pnpm --filter backend admin:create --reset-password     replace an existing password
import { PrismaPg } from "@prisma/adapter-pg";
import { createInterface } from "node:readline/promises";
import { PrismaClient } from "../generated/prisma/client.js";
import { AdminAccountError, createAdminAccount } from "../lib/admin-account.js";

try {
  process.loadEnvFile(".env");
} catch {
  // No .env file.
}

/** Reads a line from the TTY without echoing it. */
function promptHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) {
      reject(new Error("No terminal available. Set ADMIN_EMAIL and ADMIN_PASSWORD instead."));
      return;
    }
    stdout.write(question);
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n" || ch === "\u0004") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          stdin.setRawMode(false);
          stdout.write("\n");
          process.exit(130);
        }
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

async function promptEmail(): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question("Owner email: ")).trim();
  } finally {
    rl.close();
  }
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const resetPassword = process.argv.includes("--reset-password");

  const email = process.env.ADMIN_EMAIL ?? (await promptEmail());
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    password = await promptHidden("Password (min 12 characters, mixed): ");
    const again = await promptHidden("Repeat password: ");
    if (password !== again) throw new AdminAccountError("The passwords do not match");
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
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
