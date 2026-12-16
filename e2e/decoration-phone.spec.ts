import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { backdropContrast } from "./colour.ts";
import {
  holdUpFirstDraw,
  longestBlockFromEntrance,
  outsideTheRule,
  recorded,
  recordMotion,
  runningLoops,
  setPageHidden,
  shiftSinceLoad,
} from "./motion.ts";

/**
 * Ticket 239 (ADR 0046): Settings → Design shows decoration as the app draws it: the Decor
 * hues and a wash with text that reads over it, a card that lifts, a glow, a list that rises in
 * on the first draw, and a running dot's ripple that rests when nobody sees it and under
 * reduced motion. Phone first, Chromium only (design language 1.6).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
  await context.addInitScript(keepEntrances);
});

test.afterEach(async () => {
  await h.close();
});

const section = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

/** Primer's Decor values (fgColor-accent, color-ansi-cyan, fgColor-sponsors), as computed. */
const DECOR = {
  light: ["rgb(9, 105, 218)", "rgb(27, 124, 131)", "rgb(191, 57, 137)"],
  dark: ["rgb(68, 147, 248)", "rgb(57, 197, 207)", "rgb(219, 97, 162)"],
};

/**
 * The staggered list's entrances, as each started: when it ends, its delay and what it moves.
 * Kept from the page's load, since a 200 ms fade can end before a busy runner reads the page
 * (issue 522); waits until all seven have started.
 */
async function entrances(page: Page) {
  await expect
    .poll(() => page.evaluate(() => window.__entrances.length), { timeout: 5_000 })
    .toBe(7);
  return page.evaluate(() => window.__entrances);
}

/** The staggered-list entrances running now, by name. */
const liveEntrances = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter(
        (animation) =>
          (animation.effect as KeyframeEffect).target?.getAttribute("data-slot") ===
          "stagger-item",
      )
      .map((animation) => (animation as CSSAnimation).animationName),
  );

declare global {
  interface Window {
    __entrances: { name: string; delay: number; endTime: number; duration: number }[];
    __cssAnimationOf: (
      el: Element,
      name: string,
    ) => { delay: number; endTime: number; duration: number } | undefined;
  }
}

/**
 * Keeps each staggered-list entrance as it starts, so a read after it ends still has it. The
 * motion recorder, set up first, reads each one.
 */
function keepEntrances(): void {
  window.__entrances = [];
  addEventListener(
    "animationstart",
    (event) => {
      const target = event.target as Element;
      if (target.getAttribute("data-slot") !== "stagger-item") return;
      // Read from the style sheets once the fade has ended, as WebKit can tell of it (issue 520).
      const animation = window.__cssAnimationOf(target, event.animationName);
      if (!animation) return;
      const { delay, endTime, duration } = animation;
      window.__entrances.push({ name: event.animationName, delay, endTime, duration });
    },
    true,
  );
}

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, the Decor hues and their washes show, and text over a wash reads`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${h.base}/settings/design`);
    const colours = section(page, "1.1 Colour roles");
    const decor = colours.getByRole("list", { name: "Decor", exact: true });
    for (const value of DECOR[scheme]) await expect(decor).toContainText(value);

    const washes = colours.getByRole("list", { name: "Washes" }).getByRole("listitem");
    await expect(washes).toHaveCount(3);
    for (const wash of await washes.all()) {
      // The wash shows: its top isn't the page's own colour.
      expect(await wash.evaluate((el) => getComputedStyle(el).backgroundImage)).toMatch(
        /gradient/,
      );
      for (const line of await wash.getByRole("paragraph").all()) {
        const { ratio, text, worst } = await backdropContrast(line);
        expect(ratio, `${text} over ${worst}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
}

test("the staggered list rises in on the first draw, in place within 700 ms, shifting nothing", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);
  const list = page.getByRole("list", { name: "Staggered list" });
  await expect(list.getByRole("listitem")).toHaveCount(7);
  const rises = await entrances(page);
  expect(rises.length).toBe(7);
  for (const rise of rises) {
    expect(rise.name).toBe("decor-rise");
    expect(rise.endTime).toBeLessThanOrEqual(700);
  }
  // 40 ms apart, and the seventh arrives with the sixth.
  expect(rises.map((rise) => rise.delay)).toEqual([0, 40, 80, 120, 160, 200, 200]);

  await page.waitForTimeout(800);
  expect(await shiftSinceLoad(page)).toBeLessThan(0.001);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("a change of state doesn't rise the list again", async ({ page }) => {
  await page.goto(`${h.base}/settings/design`);
  await expect(page.getByRole("list", { name: "Staggered list" })).toBeVisible();
  await page.waitForTimeout(900);
  const rose = (await recorded(page)).filter((each) => each.on === "stagger-item").length;
  expect(rose).toBe(7);
  // Light and Dark redraw the whole page with new state.
  const shownIn = page.getByRole("radiogroup", { name: "Shown in" });
  await shownIn.getByRole("radio", { name: "Dark" }).click();
  await shownIn.getByRole("radio", { name: "Light" }).click();
  await page.waitForTimeout(300);
  expect((await recorded(page)).filter((each) => each.on === "stagger-item").length).toBe(
    rose,
  );
  expect(await liveEntrances(page)).toEqual([]);
});

/** The ripples running now. */
const ripples = async (page: Page) =>
  (await runningLoops(page)).filter((loop) => loop.name === "decor-ripple");

test("the running dot ripples, and rests while the page is hidden or it is off-screen", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);
  const dot = page.locator('[data-slot="ripple"]');
  await dot.scrollIntoViewIfNeeded();
  await expect
    .poll(() => ripples(page))
    .toEqual([{ on: "ripple::after", name: "decor-ripple" }]);

  await setPageHidden(page, true);
  expect(await ripples(page)).toEqual([]);
  await setPageHidden(page, false);
  // WebKit read the resumed ripple as not yet running straight after the change, though it
  // runs again within a frame or two; wait that long, and no longer (the iPhone run, PR 549).
  await expect.poll(() => ripples(page), { timeout: 500 }).toHaveLength(1);

  await page.getByRole("heading", { level: 1, name: "Design" }).scrollIntoViewIfNeeded();
  await page.locator("main").evaluate((main) => main.scrollTo({ top: 0 }));
  await expect.poll(() => ripples(page)).toEqual([]);
  await dot.scrollIntoViewIfNeeded();
  await expect.poll(() => ripples(page)).toHaveLength(1);

  // A loop moves by transform and opacity only.
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("a card doesn't lift on a phone, which has no hover, and a glow shows by opacity", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);
  const card = section(page, "1.5 Shape and elevation").locator(".decor-lift");
  await card.scrollIntoViewIfNeeded();
  // A phone has no hover: it doesn't lift there.
  expect(await card.evaluate((el) => getComputedStyle(el).translate)).toBe("none");
  const glow = section(page, "1.5 Shape and elevation").locator("[data-on].decor-glow");
  await expect(glow).toHaveCSS("opacity", "1");
});

test("under reduced motion the list fades in together at close, and no loop runs", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${h.base}/settings/design`);
  await expect(page.getByRole("list", { name: "Staggered list" })).toBeVisible();
  // As on a busy runner, the read comes after the 200 ms fades have ended (issue 522).
  await page.waitForTimeout(300);
  const fades = await entrances(page);
  expect(fades).toHaveLength(7);
  for (const fade of fades) {
    expect(fade).toEqual(
      expect.objectContaining({ name: "motion-fade-in", delay: 0, duration: 200 }),
    );
  }
  await page.locator('[data-slot="ripple"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  expect(
    (await runningLoops(page)).filter((loop) => loop.name.startsWith("decor-")),
  ).toEqual([]);
  const moved = await recorded(page);
  expect(
    moved.filter((each) => each.on === "stagger-item").map((each) => each.properties),
  ).toEqual(Array(7).fill(["opacity"]));
  expect(moved.filter((each) => each.durationMs === 0)).toEqual([]);
});

/** An item of the Staggered list, which rises in on the page's first draw. */
const STAGGER_ITEM = '[data-slot="stagger-item"]';

test("the Design page's decoration blocks no frame for long", async ({
  page,
  context,
}) => {
  // The page's first draw held up for 150 ms, as a loaded runner holds it (issue 321): drawing
  // the whole Design page is the page's own cost, about 100 ms on main with no decoration.
  await holdUpFirstDraw(context, STAGGER_ITEM);
  await page.goto(`${h.base}/settings?tab=k-factory`);
  await page.getByRole("button", { name: "Show the design language" }).click();
  // Counted from the list's first rise, while it rises and the ripple plays, however late the
  // test looks: the frame that drew the page ended before anything in it moved.
  const blocked = await longestBlockFromEntrance(page, STAGGER_ITEM, async () => {
    await page.locator('[data-slot="ripple"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
  });
  expect(blocked).toBeLessThan(100);
});
