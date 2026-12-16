import { randomUUID } from "node:crypto";
import type { FastifyRequest } from "fastify";
import fp from "fastify-plugin";

const SAFE_ID = /^[A-Za-z0-9._-]{1,128}$/;

/** Used as Fastify's genReqId: honours a well-formed incoming x-request-id, else a fresh UUID. */
export function genReqId(req: Pick<FastifyRequest["raw"], "headers">): string {
  const incoming = req.headers["x-request-id"];
  const value = Array.isArray(incoming) ? incoming[0] : incoming;
  return value && SAFE_ID.test(value) ? value : randomUUID();
}

/** Echoes the request id on every response. */
export const requestIdPlugin = fp(
  async (app) => {
    app.addHook("onRequest", async (req, reply) => {
      reply.header("x-request-id", req.id);
    });
  },
  { name: "request-id" },
);
