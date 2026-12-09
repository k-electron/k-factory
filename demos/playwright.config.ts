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
        // Playwright draws the page at its CSS size, so a bigger video only pads it: the
        // video is the viewport's size, and the app fills the frame (#55).
        video: { mode: "on", size: phone.viewport },
      },
    },
  ],
});
