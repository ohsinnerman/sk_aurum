// pnpm --filter backend job:retention : runs the data-retention job once and exits.
import { PrismaPg } from "@prisma/adapter-pg";
import { loadEnv } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";
import { systemClock } from "../lib/clock.js";
import { runRetention } from "../jobs/retention.js";

try {
  process.loadEnvFile(".env");
} catch {
  // No .env file.
}

const env = loadEnv();
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
const log = {
  info: (obj: unknown, msg?: string) => console.log(msg ?? "", JSON.stringify(obj)),
  error: (obj: unknown, msg?: string) => console.error(msg ?? "", obj),
};
try {
  const counts = await runRetention(prisma, {
    clock: systemClock,
    enquiryRetentionMonths: env.ENQUIRY_RETENTION_MONTHS,
    // The CLI logger only needs these two methods.
    log: log as never,
  });
  console.log("Retention complete:", counts);
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
