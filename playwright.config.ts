import { existsSync } from "node:fs";
import { defineConfig, devices, webkit } from "@playwright/test";

/**
 * Seam 2: the browser. Each test boots its own server in-process (test/harness.ts) with real
 * tmux and a stand-in for `claude`, and serves the production build from dist/web, which
 * `pnpm test:e2e` builds first. Mobile web is the primary target (PRINCIPLES.md 9), so the
 * phone project runs every spec; desktop runs the ones not named `*-phone`.
 *
 * The Storyboard walks (`storyboard-NN-slug.spec.ts`, ADR 0048) run on the Pixel 7 in Chromium,
 * where motion is measured, and in WebKit at an iPhone's 390 px, close to the phone the Owner
 * uses. `pnpm test:e2e:install` installs both browsers; GitHub's runs and `pnpm ci:local` (both
 * set CI) always run WebKit, and fail if it is missing. A checkout without WebKit installed
 * runs the rest and says so, leaving WebKit to GitHub's run of the pull request.
 */
const WALK = /storyboard-\d{2}-[a-z0-9-]+\.spec\.ts$/;
const withWebKit = !!process.env.CI || existsSync(webkit.executablePath());
// Said once, by the run, not again by each worker.
if (!withWebKit && process.env.TEST_WORKER_INDEX === undefined)
  console.log(
    "playwright: WebKit isn't installed here (pnpm test:e2e:install), so the Storyboard walks run in Chromium only; GitHub's run walks them in WebKit too.",
  );

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  timeout: 30_000,
  expect: {
    timeout: 10_000,
    // The docs' screenshots are the only visual baselines, kept where the docs show them
    // (ticket 296): `pnpm docs:screenshots` writes them.
    toHaveScreenshot: { pathTemplate: "docs/screenshots/{arg}{ext}" },
  },
  outputDir: "test-results",
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    {
      name: "desktop",
      testIgnore: [/-phone\.spec\.ts/, WALK],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
    ...(withWebKit
      ? [{ name: "iphone", testMatch: WALK, use: { ...devices["iPhone 14"] } }]
      : []),
  ],
});
