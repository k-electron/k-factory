import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { networkSwitch, showThePage } from "../e2e/network.ts";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #51: after the phone sleeps or loses the network, the terminal comes back by itself. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("the terminal comes back after the phone sleeps", async ({ page }) => {
  const network = await networkSwitch(page);
  await openGrillSession(h, page);
  await chapter(page, "The phone sleeps", "Its network drops mid-Grill");
  await showThePage(page, "hidden");
  await network.drop();
  const badge = page.getByRole("status").filter({ hasText: "Reconnecting…" });
  await expect(badge).toBeVisible();
  await spotlight(badge, "The terminal says it is reconnecting");

  await chapter(page, "Typing while it reconnects", "Keys are kept, not lost");
  const keys = page.locator(".xterm-helper-textarea");
  for (const key of " yes") await keys.press(key === " " ? "Space" : key);
  await pause(1500);

  await chapter(page, "The phone wakes", "It reconnects at once and sends the kept keys");
  network.restore();
  await showThePage(page, "visible");
  await expect(badge).toBeHidden();
  await keys.press("Enter");
  await expect.poll(() => h.launches()[0]?.input).toMatch(/ yes\n$/);
  await spotlight(
    page.locator(".xterm-rows"),
    "Claude Code got the reply typed while asleep",
  );
});
