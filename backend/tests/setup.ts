import { afterAll } from "vitest";
import { disconnectTestPrisma } from "../src/test-utils/app.js";

afterAll(async () => {
  await disconnectTestPrisma();
});
