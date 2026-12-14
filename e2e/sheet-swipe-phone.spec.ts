import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly, THROUGH_CDP } from "./engines.ts";
import { recorded, recordMotion } from "./motion.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 404 (spec #173, design language 2.1): on a phone a sheet is a Drawer from the bottom,
 * and a swipe down closes it just as Close does, leaving nothing in history. A swipe that starts
 * in content scrolled down scrolls it instead, and with reduced motion the sheet fades rather
 * than slides (ADR 0029).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

const historyLength = (page: Page) => page.evaluate(() => window.history.length);

/** A board with one Idea on Grill; its chip opens the Idea's sheet. */
async function board(page: Page): Promise<{ ws: string; chip: Locator }> {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const idea = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
      title: "Faster sync",
    })
  ).body.id;
  const grill = (await h.state()).stages.find(
    (s: { name: string }) => s.name === "Grill",
  )?.id;
  await h.api("POST", `/api/ideas/${idea}/moves`, { to: grill });
  await page.goto(`${h.base}/w/${ws}`);
  const chip = page.getByRole("button", { name: "Faster sync", exact: true });
  await expect(chip).not.toHaveAccessibleDescription(/Not synced yet/);
  return { ws, chip };
}

async function openSheet(page: Page, chip: Locator): Promise<Locator> {
  await chip.click();
  const sheet = page.getByRole("dialog", { name: "Faster sync" });
  await expect(sheet).toBeVisible();
  await untilSheetRests(page);
  return sheet;
}

/** A finger drawn down the screen from `(x, y)` by `by` px, as touch events. */
async function swipeDown(page: Page, x: number, y: number, by: number) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: at === undefined ? [] : [{ x, y: at }],
    });
  await touch("touchStart", y);
  const steps = 12;
  for (let step = 1; step <= steps; step++) {
    await touch("touchMove", y + (by * step) / steps);
    await page.waitForTimeout(16);
  }
  await touch("touchEnd");
  await cdp.detach();
}

/** The part of the sheet that scrolls: the sheet itself, or the one element in it that does. */
function scroller(sheet: Locator): Promise<number> {
  return sheet.evaluate((root) => {
    const all = [root, ...root.querySelectorAll("*")] as HTMLElement[];
    const index = all.findIndex(
      (el) =>
        /(auto|scroll)/.test(getComputedStyle(el).overflowY) &&
        el.scrollHeight > el.clientHeight + 1,
    );
    if (index >= 0) all[index]?.setAttribute("data-test-scroller", "");
    return index;
  });
}

test(
  "a swipe down closes the Idea's sheet onto the board, and history doesn't grow",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    const { ws, chip } = await board(page);
    const sheet = await openSheet(page, chip);
    const before = await historyLength(page);

    const title = await sheet.getByRole("heading", { name: "Faster sync" }).boundingBox();
    if (!title) throw new Error("the sheet's title isn't drawn");
    await swipeDown(page, title.x + 20, title.y + title.height / 2, 400);

    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL(`${h.base}/w/${ws}`);
    await expect(chip).toBeVisible();
    expect(await historyLength(page)).toBe(before);
  },
);

test(
  "a swipe that starts in the sheet's scrolled content scrolls it rather than closing it",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    // A short screen, so the Idea's sheet is taller than it and scrolls.
    await page.setViewportSize({ width: 390, height: 560 });
    const { chip } = await board(page);
    const sheet = await openSheet(page, chip);
    expect(await scroller(sheet)).toBeGreaterThanOrEqual(0);
    const content = page.locator("[data-test-scroller]");
    await content.evaluate((el) => {
      el.scrollTop = 200;
    });
    const from = await content.evaluate((el) => el.scrollTop);
    expect(from).toBeGreaterThan(100);

    const box = await content.boundingBox();
    if (!box) throw new Error("the sheet's content isn't drawn");
    await swipeDown(page, box.x + box.width / 2, box.y + box.height / 2, 120);

    await expect(sheet).toBeVisible();
    await expect.poll(() => content.evaluate((el) => el.scrollTop)).toBeLessThan(from);
  },
);

test(
  "with reduced motion, the sheet fades in and a swipe closes it, and it never slides",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { chip } = await board(page);
    const sheet = await openSheet(page, chip);
    const slot = await sheet.getAttribute("data-slot");

    const title = await sheet.getByRole("heading", { name: "Faster sync" }).boundingBox();
    if (!title) throw new Error("the sheet's title isn't drawn");
    await swipeDown(page, title.x + 20, title.y + title.height / 2, 400);
    await expect(sheet).toHaveCount(0);

    const panel = (await recorded(page)).filter((each) => each.on === slot);
    expect(panel.length).toBeGreaterThan(0);
    expect(panel.flatMap((each) => each.properties)).not.toContainEqual(
      expect.stringMatching(/transform|translate/),
    );
    expect(panel.flatMap((each) => each.properties)).toContain("opacity");
  },
);

test("at rest a phone's sheet carries no transform, so WebKit cuts nothing in it by a fraction of a pixel", async ({
  page,
}) => {
  // Storyboards 2 and 3 failed in WebKit with Open Session and Answer "in view" at a ratio of
  // 0.9999: WebKit maps a clip through a transformed sheet a 64th of a pixel short. The sheet
  // moves by transform only while it opens, closes or follows a finger.
  const { chip } = await board(page);
  const sheet = await openSheet(page, chip);
  await expect
    .poll(() =>
      sheet.evaluate((el) => {
        const style = getComputedStyle(el);
        return { transform: style.transform, willChange: style.willChange };
      }),
    )
    .toEqual({ transform: "none", willChange: "auto" });
});
