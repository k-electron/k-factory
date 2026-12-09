import { defineConfig, devices } from "@playwright/test";

/**
 * Seam 2: the browser. Each test boots its own server in-process (test/harness.ts) with real
 * tmux and a stand-in for `claude`, and serves the production build from dist/web, which
 * `pnpm test:e2e` builds first. Mobile web is the primary target (PRINCIPLES.md 9), so the
 * phone project runs every spec; desktop runs the ones not named `*-phone`.
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  timeout: 30_000,
  expect: { timeout: 10_000 },
  outputDir: "test-results",
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    {
      name: "desktop",
      testIgnore: /-phone\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
});
