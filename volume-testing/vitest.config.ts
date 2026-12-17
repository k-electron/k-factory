import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Volume testing: the API random walks, run by hand (see README.md). */
export default defineConfig({
  root: fileURLToPath(new URL("..", import.meta.url)),
  test: {
    include: ["volume-testing/**/*.test.ts"],
    testTimeout: 4 * 60 * 60_000,
    hookTimeout: 60_000,
  },
});
