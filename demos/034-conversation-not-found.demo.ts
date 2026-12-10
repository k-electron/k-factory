import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/** #150: when Carry on can't find the conversation, a new one starts and the Session says so. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("Conversation not found", async ({ page }) => {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "hello");
  await expect(page.locator(".xterm-rows")).toContainText("got: hello");

  await chapter(page, "Claude Code dies", "And its saved conversation is gone too");
  const first = h.launches()[0];
  process.kill(first?.pid as number, "SIGKILL");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();
  h.loseConversation(first?.args[1] as string);
  const carryOn = page.getByRole("button", { name: "Carry on" });
  await spotlight(carryOn, "Carry on as usual");
  await tap(carryOn);
  await expect(page.locator(".xterm-rows")).toContainText("Carry on where you stopped.");

  await chapter(page, "Never silently", "A new conversation started in its place");
  const notice = "Its conversation couldn't be found, so this is a new one.";
  await spotlight(page.getByText(notice), "The Session says so, and you can dismiss it");

  await chapter(page, "The History", "The note stays on the Session's row");
  await tap(page.getByRole("button", { name: "Back" }));
  await tap(
    page
      .getByRole("region", { name: "Grill" })
      .getByRole("button", { name: "Dark mode", exact: true }),
  );
  const history = page.getByRole("region", { name: "History" });
  await history.scrollIntoViewIfNeeded();
  await spotlight(
    history.getByRole("listitem").last(),
    "Its conversation couldn't be found",
  );
});
