import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/** #149: a stopped Session says why, and Carry on picks it up again in one tap. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("Carry on", async ({ page }) => {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "hello");
  await expect(page.locator(".xterm-rows")).toContainText("got: hello");

  await chapter(page, "tmux goes away", "As if the Host restarted mid-Session");
  await h.tmux.killServer();
  const stopped = page.getByText("This Session stopped");
  await expect(stopped).toBeVisible();
  await spotlight(page.getByText("tmux or the Host went away"), "It says why");

  await chapter(page, "Carry on", "Same Stage, Launch options and conversation");
  const carryOn = page.getByRole("button", { name: "Carry on" });
  await spotlight(carryOn, "One tap");
  await tap(carryOn);
  await expect(page.locator(".xterm-rows")).toContainText("Carry on where you stopped.");
  await spotlight(
    page.locator(".xterm-rows"),
    "Resumed, with a check-the-working-tree Prompt typed in, not sent",
  );

  await chapter(page, "The History", "The old Session reads Closed, the new one Running");
  await tap(page.getByRole("button", { name: "Back" }));
  await tap(
    page
      .getByRole("region", { name: "Grill" })
      .getByRole("button", { name: "Dark mode", exact: true }),
  );
  const history = page.getByRole("region", { name: "History" });
  await history.scrollIntoViewIfNeeded();
  await expect(history.getByRole("listitem").nth(-2)).toContainText("Closed");
  await spotlight(history.getByRole("listitem").last(), "Carried on where it stopped");
});
