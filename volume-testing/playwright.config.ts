import { defineConfig, devices } from "@playwright/test";

/** Volume testing: random UI walks on a phone, run by hand (see README.md). */
export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts$/,
  fullyParallel: true,
  reporter: [["list"]],
  timeout: 15 * 60_000,
  expect: { timeout: 10_000 },
  outputDir: "../test-results/volume",
  // No step waits for ever on an element a drop moved away.
  projects: [
    {
      name: "phone",
      use: { ...devices["Pixel 7"], actionTimeout: 5_000, navigationTimeout: 15_000 },
    },
  ],
});
