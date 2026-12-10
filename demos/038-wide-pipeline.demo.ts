import { expect, test } from "@playwright/test";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, webDir } from "./lib.ts";

/** #70: on a wide screen the Pipeline sits beside the terminal, with this Idea marked. */
let h: Harness;
const wide = { width: 1280, height: 800 };

test.use({
  viewport: wide,
  screen: wide,
  deviceScaleFactor: 1,
  isMobile: false,
  hasTouch: false,
  video: { mode: "on", size: wide },
});

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("The Pipeline beside the terminal", async ({ page }) => {
  await openGrillSession(h, page);
  await chapter(page, "A wide screen", "A laptop or a tablet in landscape");
  const panel = page.getByRole("region", { name: "Pipeline" });
  await expect(panel).toBeVisible();
  await spotlight(panel, "The Pipeline stays in view while the Session runs");
  const grill = panel.getByRole("region", { name: "Grill" });
  await spotlight(
    grill.locator("[aria-current='true']"),
    "The Idea this Session is for is marked",
  );
  await spotlight(
    page.locator(".xterm-screen"),
    "The terminal keeps the rest of the screen",
  );
  await tap(grill.locator("[aria-current='true']"));
  await expect(page.getByRole("dialog")).toBeVisible();
  await spotlight(page.getByRole("dialog"), "Its sheet opens from the panel");
});
