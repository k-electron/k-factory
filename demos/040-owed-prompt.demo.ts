import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, webDir } from "./lib.ts";

/**
 * #151: k-factory restarts (an update, say) while a Session's Claude Code is still starting.
 * Once Claude Code is ready, the Stage's Prompt is typed in anyway, once, unsent.
 */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("A restart still types the Prompt", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Dark mode" });
  // Claude Code takes its time to start, so the Prompt is still owed.
  const release = h.holdReady();
  await page.goto(`${h.base}/w/${ws.body.id}`);

  await chapter(page, "A slow start", "Claude Code is still starting in the new Session");
  await tap(page.getByRole("button", { name: "Dark mode", exact: true }));
  await tap(page.getByRole("button", { name: "Start Grill" }));
  await expect(page).toHaveURL(/\/s\//);
  const screen = page.locator(".xterm-rows");
  await expect(screen).toContainText("fake claude ready");
  await spotlight(screen, "The Grill Prompt isn't typed yet");

  await chapter(
    page,
    "k-factory restarts",
    "An update, say, before Claude Code is ready",
  );
  const session = new URL(page.url()).pathname;
  await h.restart();
  await page.goto(`${h.base}${session}`);
  await expect(screen).toContainText("fake claude ready");
  await spotlight(screen, "The Session kept running through it");

  await chapter(page, "Claude Code is ready", "k-factory remembers what it still owed");
  release();
  await expect(screen).toContainText("/grill-with-docs");
  await spotlight(screen, "The Prompt is typed in once, for you to edit and send");
});
