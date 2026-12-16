import { PrismaPg } from "@prisma/adapter-pg";
import fp from "fastify-plugin";
import { PrismaClient } from "../generated/prisma/client.js";

export interface DbOptions {
  connectionString: string;
  /** Maximum pg pool connections (keep it small on serverless). */
  poolMax?: number;
  /** Inject a client (tests). An injected client is NOT disconnected on close: the caller owns it. */
  prisma?: PrismaClient;
}

export const dbPlugin = fp<DbOptions>(
  async (app, opts) => {
    const owned = !opts.prisma;
    const prisma =
      opts.prisma ??
      new PrismaClient({
        adapter: new PrismaPg({
          connectionString: opts.connectionString,
          ...(opts.poolMax ? { max: opts.poolMax } : {}),
        }),
      });
    app.decorate("prisma", prisma);
    if (owned) {
      app.addHook("onClose", async () => {
        await prisma.$disconnect();
      });
    }
  },
  { name: "db" },
);
