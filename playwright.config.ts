import { existsSync } from "node:fs";
import { defineConfig, devices, webkit } from "@playwright/test";

/**
 * Seam 2: the browser. Each test boots its own server in-process (test/harness.ts) with real
 * tmux and a stand-in for `claude`, and serves the production build from dist/web, which
 * `pnpm test:e2e` builds first. Mobile web is the primary target (PRINCIPLES.md 9), so the
 * phone project runs every spec; desktop runs the ones not named `*-phone`.
 *
 * The Owner's phone is an iPhone, so every phone spec and Storyboard walk
 * (`storyboard-NN-slug.spec.ts`, ADR 0048) also runs in WebKit on an iPhone 14, 390 px (ticket
 * 391); motion is measured on the Pixel 7 in Chromium. A test WebKit can't run says why with
 * `chromiumOnly` (e2e/engines.ts) and is left out there. `pnpm test:e2e:install` installs both
 * browsers; GitHub's runs and `pnpm ci:local` (both set CI) always run WebKit, and fail if it is
 * missing. A checkout without WebKit installed runs the rest and says so, leaving WebKit to
 * GitHub's run of the pull request.
 */
const PHONE = /-phone\.spec\.ts$/;
const WALK = /storyboard-\d{2}-[a-z0-9-]+\.spec\.ts$/;
const withWebKit = !!process.env.CI || existsSync(webkit.executablePath());
// Said once, by the run, not again by each worker.
if (!withWebKit && process.env.TEST_WORKER_INDEX === undefined)
  console.log(
    "playwright: WebKit isn't installed here (pnpm test:e2e:install), so the phone specs and Storyboard walks run in Chromium only; GitHub's run runs them in WebKit too.",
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
      testIgnore: [PHONE, WALK],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
    ...(withWebKit
      ? [
          {
            name: "iphone",
            testMatch: [PHONE, WALK],
            grepInvert: /@chromium-only/,
            use: { ...devices["iPhone 14"] },
          },
        ]
      : []),
  ],
});
