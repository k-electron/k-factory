import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { networkSwitch, showThePage } from "./network.ts";
import { openGrillSession } from "./session.ts";

/** #51: after the phone sleeps or loses the network, the terminal comes back by itself. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("keys typed while the connection is down reach Claude Code once, in order", async ({
  page,
}) => {
  const network = await networkSwitch(page);
  await openGrillSession(h, page);
  const badge = page.getByRole("status").filter({ hasText: "Reconnecting…" });
  await expect(badge).toBeHidden();

  await network.drop();
  await expect(badge).toBeVisible();
  const keys = page.locator(".xterm-helper-textarea");
  await keys.press("a");
  await keys.press("b");
  await keys.press("c");
  // The third retry refused, 3.5 s in: the next waits 4 s, so the quiet below tests the wake
  // alone, however late the browser tells of each close (issue 691).
  await expect
    .poll(() => network.refused(), { timeout: 10_000, intervals: [50] })
    .toBeGreaterThanOrEqual(3);

  // The network coming back while the page is hidden doesn't retry yet: the phone sleeps.
  await showThePage(page, "hidden");
  network.restore();
  await page.evaluate('window.dispatchEvent(new Event("online"))');
  await pause(600);
  await expect(badge).toBeVisible();
  // Waking it retries at once, without waiting for the backoff.
  await showThePage(page, "visible");
  await expect(badge).toBeHidden({ timeout: 800 });
  await keys.press("Enter");
  // Typed after the line the Grill preloads, once each and in order.
  await expect.poll(() => h.launches()[0]?.input).toMatch(/Idea: Dark modeabc\n$/);
});
