/**
 * Ticket 264, part 2 (Storyboard 16, steps 2 and 3): the Stages in Settings and a Stage's Routes
 * are put in order by dragging each by its handle, held a moment on a phone, as the board's
 * chips are. The row rides above the list while a slot opens where it will land, and nothing
 * else on the page shifts.
 */
import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly, THROUGH_CDP } from "./engines.ts";
import { recordMotion, shiftDuring } from "./motion.ts";
import { untilSheetRests } from "./sheet.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";
import { centre } from "./touch.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

const stageList = (page: Page) => page.getByRole("list", { name: "Stages" });

/** The handle of the Stage named `name` in Settings' list. */
const stageHandle = (page: Page, name: string) =>
  stageList(page).getByRole("button", { name: `Drag ${name}`, exact: true });

/**
 * Settings has drawn: its sections' rise on the first draw is over, so the rows are where they
 * rest before a finger lands on one.
 */
async function drawn(page: Page) {
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.waitForTimeout(300);
}

/**
 * A finger held on `from` long enough to lift it, then moved in small steps until it is over
 * `to`'s centre as it was when the finger went down, and lifted there.
 */
async function holdAndDrag(page: Page, from: Locator, to: Locator) {
  const cdp = await page.context().newCDPSession(page);
  const a = await centre(from);
  const b = await centre(to);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  await touch("touchStart", a.x, a.y);
  await page.waitForTimeout(450);
  const steps = 24;
  for (let step = 1; step <= steps; step++) {
    await touch("touchMove", a.x, a.y + ((b.y - a.y) * step) / steps);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(300);
  await touch("touchEnd", a.x, b.y);
}

test(
  "dragging the 12th Stage onto the 5th place moves it there in one gesture, and saves the order",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    const { stages } = await h.state();
    const moved = stages[11];
    const fifth = stages[4];
    if (!moved || !fifth) throw new Error("The Pipeline has fewer than 12 Stages");
    await page.goto(`${h.base}/settings?tab=pipeline`);
    // Both rows in view, centred on the screen, as a thumb would hold them before it drags.
    await expect(stageHandle(page, moved.name)).toBeAttached();
    await page.evaluate(
      ({ a, b }) => {
        const handle = (name: string) =>
          [...document.querySelectorAll("[data-reorder-handle]")].find(
            (each) => each.getAttribute("aria-label") === `Drag ${name}`,
          );
        const main = document.querySelector("main");
        const top = handle(a)?.getBoundingClientRect();
        const bottom = handle(b)?.getBoundingClientRect();
        if (!main || !top || !bottom) throw new Error("No handles to centre");
        const view = main.getBoundingClientRect();
        main.scrollBy(0, (top.top + bottom.bottom) / 2 - (view.top + view.bottom) / 2);
      },
      { a: fifth.name, b: moved.name },
    );
    await expect(stageHandle(page, fifth.name)).toBeInViewport();
    await expect(stageHandle(page, moved.name)).toBeInViewport();
    await drawn(page);

    const shift = await shiftDuring(page, () =>
      holdAndDrag(page, stageHandle(page, moved.name), stageHandle(page, fifth.name)),
    );
    expect(shift).toBeLessThan(0.001);

    const expected = [
      ...stages.slice(0, 4).map((s) => s.id),
      moved.id,
      ...stages
        .slice(4)
        .filter((s) => s.id !== moved.id)
        .map((s) => s.id),
    ];
    await eventually(async () => {
      expect((await h.state()).stages.map((s) => s.id)).toEqual(expected);
    });
    await expect(stageList(page).getByRole("link").nth(4)).toHaveAccessibleName(
      new RegExp(`^${moved.name} `),
    );
    // The handle is a full thumb's reach, and the row's text is still the way into its editor.
    const box = await stageHandle(page, moved.name).boundingBox();
    expect(tapLength(box?.height)).toBeGreaterThanOrEqual(TAP_TARGET);
    expect(tapLength(box?.width)).toBeGreaterThanOrEqual(TAP_TARGET);
  },
);

test(
  "a Stage let go where it started stays, and nothing is saved",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    const { stages } = await h.state();
    const third = stages[2];
    if (!third) throw new Error("The Pipeline has fewer than 3 Stages");
    let saves = 0;
    page.on("request", (request) => {
      if (request.method() === "PUT" && request.url().endsWith("/api/stages/order"))
        saves++;
    });
    await page.goto(`${h.base}/settings?tab=pipeline`);
    const handle = stageHandle(page, third.name);
    await drawn(page);
    await holdAndDrag(page, handle, handle);
    await page.waitForTimeout(500);
    expect(saves).toBe(0);
    expect((await h.state()).stages.map((s) => s.id)).toEqual(stages.map((s) => s.id));
  },
);

test(
  "a Route row has a handle and one More, and dragging it by the handle reorders the Routes",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    await page.goto(`${h.base}/settings?tab=pipeline`);
    await stageList(page)
      .getByRole("link", { name: /^Triage / })
      .click();
    const editor = page.getByRole("dialog", { name: "Triage" });
    await expect(editor).toBeVisible();
    await untilSheetRests(page);
    const rows = editor
      .getByRole("list", { name: "Triage Routes" })
      .getByRole("listitem");
    const names = async () =>
      (await h.state()).stages
        .find((s) => s.name === "Triage")
        ?.routes.map((route) => route.id) ?? [];
    const before = await names();
    expect(before.length).toBeGreaterThan(1);

    const first = rows.nth(0);
    const second = rows.nth(1);
    await expect(first.getByRole("button")).toHaveCount(2);
    const handle = first.getByRole("button", { name: /^Drag Route / });
    await expect(handle).toBeVisible();
    await expect(first.getByRole("button", { name: /^More for Route / })).toBeVisible();
    await second.scrollIntoViewIfNeeded();

    await holdAndDrag(page, handle, second.getByRole("button", { name: /^Drag Route / }));
    await eventually(async () => {
      expect(await names()).toEqual([before[1], before[0], ...before.slice(2)]);
    });
    await expect(editor).toBeVisible();
  },
);
