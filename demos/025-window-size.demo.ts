import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { showThePage } from "../e2e/network.ts";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #52: only a page the Owner can see sizes a Session, so a hidden tab can't shrink the phone. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("a hidden tab doesn't shrink the phone's Session", async ({ page, context }) => {
  const sessionId = await openGrillSession(h, page);
  const phone = await h.paneSize(sessionId);
  await chapter(
    page,
    "A narrow tab opens the same Session",
    "Left open on another Device, hidden",
  );
  const tab = await context.newPage();
  await tab.setViewportSize({ width: 320, height: 400 });
  await tab.addInitScript(
    'Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true })',
  );
  await tab.goto(page.url());
  await expect(tab.locator(".xterm-rows")).toContainText("/grill-with-docs");
  await pause(800);
  expect(await h.paneSize(sessionId)).toEqual(phone);
  const terminal = page.locator(".xterm-rows");
  await spotlight(terminal, "The phone keeps the whole width");

  await chapter(
    page,
    "Switching to that Device",
    "The Session takes its size while it's in view",
  );
  await showThePage(page, "hidden");
  await showThePage(tab, "visible");
  await expect
    .poll(async () => (await h.paneSize(sessionId)).cols)
    .toBeLessThan(phone.cols);

  await chapter(page, "Back on the phone", "Waking it takes the Session back");
  await showThePage(tab, "hidden");
  await showThePage(page, "visible");
  await expect.poll(() => h.paneSize(sessionId)).toEqual(phone);
  await h.send(sessionId, "/print 6");
  await expect(terminal).toContainText("line-006-end");
  await spotlight(terminal, "Claude Code draws at the phone's width again");
});
