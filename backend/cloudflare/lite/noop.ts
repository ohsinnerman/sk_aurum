/** Stand-in for plugins the Worker does not need: @fastify/swagger(-ui) (docs are off) and @fastify/static (no disk). */
import fp from "fastify-plugin";

export default fp(async () => undefined, { name: "lite-noop" });
