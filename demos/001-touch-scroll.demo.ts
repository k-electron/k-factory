import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { sessionWithScrollback } from "../e2e/scrollback.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, swipe } from "./lib.ts";

/** #47: scrolling back through a Session's scrollback with a finger, on a phone. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("Touch scrolling", async ({ page }) => {
  const sessionId = await sessionWithScrollback(h, page);
  const screen = page.locator(".xterm-screen");
  await chapter(page, "Touch scrolling", "Read back through what Claude printed");

  await spotlight(screen, "Claude printed 300 lines. The screen shows the last few");

  await spotlight(screen, "A slow drag moves one line for each line your finger travels");
  await swipe(screen, 220, 1600);
  await spotlight(screen, "Earlier lines stay right where your finger left them");

  await spotlight(screen, "Flick, and it keeps gliding, then slows to a stop");
  await swipe(screen, 260, 120);
  await page.waitForTimeout(2600);

  await spotlight(screen, "Touch while it glides to stop it. The keyboard stays down");
  await swipe(screen, 260, 120);
  await page.waitForTimeout(500);
  await swipe(screen, 0, 160);
  await page.waitForTimeout(1500);

  await spotlight(screen, "Flick up to come back to the live screen");
  for (let flick = 0; flick < 8 && (await h.scrollPosition(sessionId)) > 0; flick++) {
    await swipe(screen, -320, 120);
    await page.waitForTimeout(1500);
  }
  await expect(page.locator(".xterm-rows")).toContainText("line-300-end");
  await spotlight(screen, "Back at Claude's latest lines");
});
