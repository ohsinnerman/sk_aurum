import { unavailable } from "../../lib/errors.js";
import type { HealthRepository } from "./health.repository.js";

export function createHealthService(repo: HealthRepository) {
  return {
    liveness() {
      return { status: "ok" as const };
    },
    async readiness() {
      try {
        await repo.ping();
      } catch {
        // Details stay in logs; the client only learns the database is unavailable.
        throw unavailable("Database is not reachable");
      }
      return { status: "ok" as const, db: "ok" as const };
    },
  };
}
export type HealthService = ReturnType<typeof createHealthService>;
