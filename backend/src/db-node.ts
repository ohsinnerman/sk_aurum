import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

/** Prisma client for Node (server, CLIs, tests). The Cloudflare Worker builds its own from prisma-workers. */
export function createNodePrisma(connectionString: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}
