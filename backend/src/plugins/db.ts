import fp from "fastify-plugin";
import type { PrismaClient } from "../generated/prisma/client.js";

export interface DbOptions {
  prisma: PrismaClient;
  /** Disconnect the client when the app closes (true when the app's entry point created it for this app). */
  owned?: boolean;
}

export const dbPlugin = fp<DbOptions>(
  async (app, opts) => {
    const { prisma, owned = false } = opts;
    app.decorate("prisma", prisma);
    if (owned) {
      app.addHook("onClose", async () => {
        await prisma.$disconnect();
      });
    }
  },
  { name: "db" },
);
