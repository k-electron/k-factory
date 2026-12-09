import { defineConfig, devices } from "@playwright/test";

/**
 * Feature demos (issue #44): each `*.demo.ts` drives the real app, phone first, and records a
 * video that `scripts/demo.ts` turns into an MP4. They assert as they go, but they are kept out
 * of `pnpm check:all` because they are slow on purpose.
 */
const phone = devices["Pixel 7"];

export default defineConfig({
  testDir: ".",
  testMatch: /\.demo\.ts$/,
  reporter: [["list"]],
  timeout: 240_000,
  expect: { timeout: 15_000 },
  outputDir: "../test-results/demos",
  workers: 1,
  projects: [
    {
      name: "phone",
      use: {
        ...phone,
        video: {
          mode: "on",
          size: { width: phone.viewport.width * 2, height: phone.viewport.height * 2 },
        },
      },
    },
  ],
});
