import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { HOST_SILENCE_MS } from "../web/src/hostLink.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";
import { silentLink } from "./network.ts";

/**
 * Ticket 171: losing the Host is a page notice under the TopBar, "Can't reach the Host", with
 * how old the page's data is (design language §3.2). It can't be dismissed and goes once the
 * Host is back. A first load that fails offers Retry instead of a Spinner that never ends. A
 * stream that stays open but falls silent counts as losing the Host too (ADR 0040).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
  await h.api("POST", "/api/workspaces", { folder: h.project });
});

test.afterEach(async () => {
  await h.close();
});

const notice = (page: Page) =>
  page.getByRole("status").filter({ hasText: "Can't reach the Host" });
const workspace = (page: Page) => page.getByText("alpha", { exact: true });

test("stopping the Host shows the notice with the data's age, and its return clears it", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto(`${h.base}/`);
  await expect(workspace(page)).toBeVisible();

  let start = async () => {};
  const arriving = await shiftDuring(page, async () => {
    start = await h.down();
    await expect(notice(page)).toBeVisible();
  });
  expect(arriving).toBeLessThan(0.001);
  await expect(notice(page)).toContainText("Last read just now");
  // What was shown stays.
  await expect(workspace(page)).toBeVisible();
  // It can't be dismissed.
  await expect(notice(page).getByRole("button", { name: "Dismiss" })).toHaveCount(0);

  // The age keeps up, without announcing the notice again: one status, the same element, and
  // the age that changes is outside the live region.
  await notice(page).evaluate((el) => {
    (el as unknown as { first: boolean }).first = true;
  });
  await page.clock.fastForward("02:00");
  await expect(notice(page)).toContainText("Last read 2 min ago");
  await expect(notice(page)).toHaveCount(1);
  expect(
    await notice(page).evaluate((el) => (el as unknown as { first?: boolean }).first),
  ).toBe(true);
  await expect(notice(page).locator("[aria-live=off]")).toHaveText("2 min ago");

  const leaving = await shiftDuring(page, async () => {
    await start();
    await expect(notice(page)).toBeHidden({ timeout: 10_000 });
  });
  expect(leaving).toBeLessThan(0.001);
  await expect(workspace(page)).toBeVisible();

  const own = (await recorded(page)).filter((each) => each.on === "alert");
  expect(outsideTheRule(own)).toEqual([]);
  // It leaves with a fade.
  expect(own.at(-1)?.properties).toEqual(["opacity"]);
});

test("a failed first load offers Retry, and Retry loads", async ({ page }) => {
  const state = /\/api\/state$/;
  await page.route(state, (route) => route.abort());
  await page.goto(`${h.base}/`);
  await expect(notice(page)).toBeVisible();
  await expect(notice(page)).toContainText("Nothing has loaded yet");
  await expect(workspace(page)).toBeHidden();

  // Long enough that the next try by itself is seconds away, so only Retry can load it soon.
  await page.waitForTimeout(4000);
  await page.unroute(state);
  await notice(page).getByRole("button", { name: "Retry" }).click();
  await expect(workspace(page)).toBeVisible({ timeout: 1500 });
  await expect(notice(page)).toBeHidden();
});

test("a network that goes silent under an open stream counts as losing the Host", async ({
  page,
}) => {
  const link = await silentLink(h.server.port);
  try {
    await page.clock.install();
    await page.goto(`${link.base}/`);
    await expect(workspace(page)).toBeVisible();

    // Nothing closes and nothing errors: only the heartbeats stop.
    link.silence();
    await page.clock.fastForward(HOST_SILENCE_MS);
    await expect(async () => {
      await page.clock.fastForward(500);
      await expect(notice(page)).toBeVisible({ timeout: 200 });
    }).toPass();
    await expect(workspace(page)).toBeVisible();

    link.restore();
    await expect(async () => {
      await page.clock.fastForward(1000);
      await expect(notice(page)).toBeHidden({ timeout: 200 });
    }).toPass({ timeout: 15_000 });
  } finally {
    await link.close();
  }
});
