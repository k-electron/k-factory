import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, typeInto } from "./lib.ts";

/** #5: the board says which Idea's Session is Waiting for you, or rang the bell. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("a Session waiting for you shows on the board", async ({ page }) => {
  const sessionId = await openGrillSession(h, page);
  await chapter(page, "A Grill is running", "Claude Code works on Dark mode");
  const { workspaces } = await h.state();
  await page.goto(`${h.base}/w/${workspaces[0]?.id}`);
  const chip = page
    .getByRole("region", { name: "Grill" })
    .getByRole("button", { name: "Dark mode", exact: true });

  await chapter(page, "It stops to ask you", "A permission prompt, mid-turn");
  await h.send(sessionId, "/ask");
  await expect(chip).toHaveAccessibleDescription(/Waiting for you/);
  await spotlight(chip, "The chip shows it is Waiting for you");
  await tap(chip);
  const history = page.getByRole("region", { name: "History" });
  await expect(history).toContainText("Waiting for you");
  await spotlight(history, "So does the Idea's sheet");

  await chapter(page, "Open its terminal", "Looking doesn't answer it");
  await page.goto(`${h.base}/s/${sessionId}`);
  const terminal = page.locator(".xterm-rows");
  await expect(terminal).toContainText("Do you want to proceed?");
  await spotlight(terminal, "Still Waiting until you answer");
  await typeInto(page.locator(".xterm-helper-textarea"), "n");
  await expect
    .poll(
      async () => (await h.state()).sessions.find((s) => s.id === sessionId)?.attention,
    )
    .toBeNull();

  await chapter(page, "Away from it", "Its program rings the bell");
  await page.goto(`${h.base}/w/${workspaces[0]?.id}`);
  await h.send(sessionId, "/bell");
  await expect(chip).toHaveAccessibleDescription(/Rang the bell/);
  await spotlight(chip, "A bell shows until you open the Session");
});
