import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { HOST_SILENCE_MS } from "../web/src/hostLink.ts";
import {
  hostAnnouncement,
  hostNotice as notice,
  firstWorkspace as workspace,
} from "./host.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";
import { silentLink } from "./network.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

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

/** Marks every status region the page has now, to tell later whether one was there before. */
const markStatuses = (page: Page) =>
  page.getByRole("status").evaluateAll((all) => {
    for (const el of all) (el as unknown as { before: boolean }).before = true;
  });
const wasThereBefore = (region: Locator) =>
  region.evaluate((el) => (el as unknown as { before?: boolean }).before === true);

test("stopping the Host shows the notice with the data's age, and its return clears it", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto(`${h.base}/`);
  await expect(workspace(page)).toBeVisible();
  await markStatuses(page);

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
  // A flat band, like every Alert (design language 1.5): no shadow.
  expect(await notice(page).evaluate((el) => getComputedStyle(el).boxShadow)).toBe(
    "none",
  );

  // A screen reader hears it once: a status region that was there, empty, before the Host
  // was lost now says so, while the band itself isn't a live region.
  await expect(hostAnnouncement(page)).toHaveCount(1);
  expect(await wasThereBefore(hostAnnouncement(page))).toBe(true);
  expect(await notice(page).getAttribute("role")).toBeNull();

  // The age keeps up on the band, and isn't announced.
  await page.clock.fastForward("02:00");
  await expect(notice(page)).toContainText("Last read 2 min ago");
  await expect(notice(page)).toHaveCount(1);
  await expect(hostAnnouncement(page)).not.toContainText("ago");

  const leaving = await shiftDuring(page, async () => {
    await start();
    await expect(notice(page)).toBeHidden({ timeout: 10_000 });
  });
  expect(leaving).toBeLessThan(0.001);
  await expect(workspace(page)).toBeVisible();

  const own = (await recorded(page)).filter((each) => each.on === "alert");
  // Once the Host answers, the announcement empties again, ready for the next time.
  await expect(hostAnnouncement(page)).toHaveCount(0);
  expect(outsideTheRule(own)).toEqual([]);
  // It leaves with a fade.
  expect(own.at(-1)?.properties).toEqual(["opacity"]);
});

/** What a notice did as it went: its fade-out ended, and whether it left before that. */
interface NoticeLeaving {
  faded: boolean;
  goneBeforeFade: boolean;
}

test("the notice stays on the page until its fade has ended", async ({ page }) => {
  // Ticket 224: it used to leave about 50 ms into its 200 ms fade, cutting out mid-fade.
  await page.goto(`${h.base}/`);
  await expect(workspace(page)).toBeVisible();
  const start = await h.down();
  await expect(notice(page)).toBeVisible();
  await notice(page).evaluate((band) => {
    const seen: NoticeLeaving = { faded: false, goneBeforeFade: false };
    band.addEventListener("animationend", (event) => {
      if ((event as AnimationEvent).animationName === "motion-fade-out")
        seen.faded = true;
    });
    new MutationObserver((_, observer) => {
      if (band.isConnected) return;
      seen.goneBeforeFade = !seen.faded;
      observer.disconnect();
    }).observe(document.body, { childList: true, subtree: true });
    (window as unknown as { __notice: NoticeLeaving }).__notice = seen;
  });

  await start();
  await expect(notice(page)).toBeHidden({ timeout: 10_000 });
  const seen = await page.evaluate(
    () => (window as unknown as { __notice: NoticeLeaving }).__notice,
  );
  expect(seen).toEqual({ faded: true, goneBeforeFade: false });
});

test("a failed first load offers Retry, and Retry loads", async ({ page }) => {
  const state = /\/api\/state$/;
  await page.route(state, (route) => route.abort());
  await page.goto(`${h.base}/`);
  await expect(notice(page)).toBeVisible();
  await expect(notice(page)).toContainText("Nothing has loaded yet");
  await expect(hostAnnouncement(page)).toHaveCount(1);
  await expect(workspace(page)).toBeHidden();
  // A thumb's target on a phone (design language 1.4).
  const retry = notice(page).getByRole("button", { name: "Retry" });
  expect(tapLength((await retry.boundingBox())?.height)).toBeGreaterThanOrEqual(
    TAP_TARGET,
  );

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
