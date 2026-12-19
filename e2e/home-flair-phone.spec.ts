import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { backdropContrast } from "./colour.ts";
import { chromiumOnly, THROUGH_CDP } from "./engines.ts";
import {
  longestBlockDuring,
  outsideTheRule,
  recorded,
  recordMotion,
  runningLoops,
  setPageHidden,
  shiftDuring,
  shiftSinceLoad,
} from "./motion.ts";

/**
 * Ticket 240 (spec 238, ADR 0046): Home greets the Owner with a slow colour wash at the top of
 * its content, and its Workspace cards rise in on the first draw and answer the touch. Phone
 * first, Chromium only (design language 1.6 and 3.12).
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

const NAMES = [
  "alpha",
  "beta",
  "gamma",
  "delta",
  "epsilon",
  "zeta",
  "eta",
  "theta",
  "iota",
  "kappa",
];

/** Adds `count` Workspaces, each on its own project folder, and returns their ids. */
async function workspaces(count: number): Promise<string[]> {
  const ids: string[] = [];
  for (const name of NAMES.slice(0, count)) {
    const folder = join(h.root, "projects", name);
    mkdirSync(folder, { recursive: true });
    const made = await h.api<{ id: string }>("POST", "/api/workspaces", { folder });
    ids.push(made.body.id);
  }
  return ids;
}

/** The decorative loops running now: Home's one is its wash. */
const decorLoops = async (page: Page) =>
  (await runningLoops(page)).filter((loop) => loop.name.startsWith("decor-"));

const WASH = [{ on: "home-wash", name: "decor-drift" }];

/** The Workspace cards' entrances on Home: what each runs, its delay and when it ends. */
const entrances = (page: Page, only = "*") =>
  page.evaluate(
    (only) =>
      document
        .getAnimations()
        .filter((animation) => {
          const target = (animation.effect as KeyframeEffect).target;
          return target?.matches("main li, main li *") && target.matches(only);
        })
        .map((animation) => {
          const timing = animation.effect?.getComputedTiming();
          return {
            name: (animation as CSSAnimation).animationName,
            delay: Number(timing?.delay),
            endTime: Number(timing?.endTime),
            duration: Number(timing?.duration),
          };
        }),
    only,
  );

/** How many animations have run on the Workspace cards since the page loaded. */
const cardMotions = async (page: Page) =>
  (await recorded(page)).filter((each) => each.on === "workspace-card").length;

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, Home's wash drifts and every line of text on Home reads over it`, async ({
    page,
  }) => {
    await workspaces(3);
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(h.base);
    const cards = page.getByRole("main").getByRole("listitem");
    await expect(cards).toHaveCount(3);
    await expect.poll(() => decorLoops(page)).toEqual(WASH);
    // The wash is a picture only: nothing in it can be read or tapped.
    await expect(page.locator('[data-slot="home-wash"]')).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    await page.waitForTimeout(800);

    const banner = page.getByRole("banner");
    const lines = [
      banner.getByRole("heading", { level: 1 }),
      banner.getByText("Workspaces", { exact: true }),
    ];
    for (const card of await cards.all()) {
      lines.push(card.getByRole("button"));
      for (const line of await card.locator('[data-slot="card-description"]').all())
        lines.push(line);
    }
    expect(lines).toHaveLength(2 + 3 * 3);
    for (const line of lines) {
      const { ratio, text, worst } = await backdropContrast(line);
      expect(ratio, `${text} over ${worst}`).toBeGreaterThanOrEqual(4.5);
    }
  });
}

test("the wash is Home's alone", async ({ page }) => {
  const [id] = await workspaces(1);
  await page.goto(h.base);
  await expect.poll(() => decorLoops(page)).toEqual(WASH);
  await page.goto(`${h.base}/w/${id}`);
  await expect(page.getByRole("banner").getByRole("heading", { level: 1 })).toHaveText(
    "alpha",
  );
  await expect(page.locator('[data-slot="home-wash"]')).toHaveCount(0);
  await page.goto(`${h.base}/settings`);
  await expect(page.locator('[data-slot="home-wash"]')).toHaveCount(0);
});

test("the wash rests while the page is hidden or scrolled off-screen", async ({
  page,
}) => {
  await workspaces(10);
  await page.goto(h.base);
  await expect.poll(() => decorLoops(page)).toEqual(WASH);

  await setPageHidden(page, true);
  expect(await decorLoops(page)).toEqual([]);
  await setPageHidden(page, false);
  expect(await decorLoops(page)).toEqual(WASH);

  const main = page.getByRole("main");
  await main.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await expect.poll(() => decorLoops(page)).toEqual([]);
  await main.evaluate((el) => el.scrollTo({ top: 0 }));
  await expect.poll(() => decorLoops(page)).toEqual(WASH);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("under reduced motion the wash stands still", async ({ page }) => {
  await workspaces(3);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(h.base);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(3);
  await expect(page.locator('[data-slot="home-wash"]')).toBeAttached();
  await page.waitForTimeout(300);
  expect(await decorLoops(page)).toEqual([]);
});

test("Home's first draw shifts nothing and blocks no frame for long", async ({
  page,
}) => {
  await workspaces(3);
  await page.goto(`${h.base}/settings`);
  const blocked = await longestBlockDuring(page, async () => {
    // Back to Home within the app: Home's first draw, watched from before it starts.
    await page.getByRole("button", { name: "Up", exact: true }).click();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(3);
    await page.waitForTimeout(800);
  });
  expect(blocked).toBeLessThan(100);
  expect(await shiftSinceLoad(page)).toBeLessThan(0.001);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("on the first draw the Workspace cards rise in a step apart, in place within 700 ms", async ({
  page,
}) => {
  await workspaces(3);
  await page.goto(h.base);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(3);
  const rises = await entrances(page);
  expect(rises.map((rise) => rise.name)).toEqual(Array(3).fill("decor-rise"));
  // "Nothing needs you." rises first, then the tiles a step later (ticket 839), then the
  // cards: one stagger (ticket 471).
  expect(rises.map((rise) => rise.delay)).toEqual([80, 120, 160]);
  expect(
    await page
      .getByText("Nothing needs you.")
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("decor-rise");
  for (const rise of rises) expect(rise.endTime).toBeLessThanOrEqual(700);
  await page.waitForTimeout(800);
  expect(await shiftSinceLoad(page)).toBeLessThan(0.001);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("a card can be tapped while it is still rising", async ({ page }) => {
  const [id] = await workspaces(3);
  await page.goto(h.base);
  const first = page.getByRole("main").getByRole("listitem").first();
  await first.waitFor();
  // Where the card will be: its layout box, which the rise doesn't move.
  const box = await first.evaluate((el) => {
    const { left, top, width, height } = (el as HTMLElement).getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 - 8 };
  });
  expect((await entrances(page)).length).toBeGreaterThan(0);
  await page.touchscreen.tap(box.x, box.y);
  await expect(page).toHaveURL(`${h.base}/w/${id}`);
});

test("a refresh from the Host doesn't rise the cards again", async ({ page }) => {
  const [id] = await workspaces(3);
  await page.goto(h.base);
  const first = page.getByRole("main").getByRole("listitem").first();
  await expect(first).toContainText("0 in the Idea queue");
  await page.waitForTimeout(900);
  const rose = await cardMotions(page);
  expect(rose).toBe(3);
  await h.api("POST", `/api/workspaces/${id}/ideas`, { title: "Dark mode" });
  // Read as the refresh draws, as a slow phone (WebKit on CI, issue 521) still is a frame later.
  await expect(first).toContainText("1 in the Idea queue");
  expect(await cardMotions(page)).toBe(rose);
  // The new Idea's dot fades in on the card's picture, where it lands (design language 3.12),
  // and may still be fading here; nothing else on a card comes in again.
  expect(await entrancesBesides(page, NEW_IN_A_PICTURE)).toEqual([]);
});

/** What a card's picture gains after its first draw: it fades in where it lands. */
const NEW_IN_A_PICTURE = '[data-slot="pipeline-picture"] .decor-appear';

/** The entrances running under Home's cards on anything but `selector`'s elements. */
const entrancesBesides = (page: Page, selector: string) =>
  entrances(page, `:not(${selector})`);

test("under reduced motion the cards fade in together at close", async ({ page }) => {
  await workspaces(3);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(h.base);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(3);
  const fades = await entrances(page);
  expect(fades).toHaveLength(3);
  for (const fade of fades)
    expect(fade).toEqual(
      expect.objectContaining({ name: "motion-fade-in", delay: 0, duration: 200 }),
    );
  await page.waitForTimeout(400);
  const moved = (await recorded(page)).filter((each) => each.on === "workspace-card");
  expect(moved.map((each) => each.properties)).toEqual(Array(3).fill(["opacity"]));
  expect((await recorded(page)).filter((each) => each.durationMs === 0)).toEqual([]);
});

test(
  "under a finger a card presses 1 px down, then opens its Workspace, shifting nothing",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    const [id] = await workspaces(3);
    await page.goto(h.base);
    const card = page
      .getByRole("main")
      .getByRole("listitem")
      .first()
      .locator('[data-slot="card"]');
    await card.waitFor();
    await page.waitForTimeout(800);
    // A phone has no hover: the card never lifts there.
    expect(await card.evaluate((el) => getComputedStyle(el).translate)).toBe("none");
    const box = await card.boundingBox();
    if (!box) throw new Error("no card");
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchEnd") =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: at.x, y: at.y }],
      });
    const shift = await shiftDuring(page, async () => {
      await touch("touchStart");
      // A 1 px shift down, never a scale (ticket 849).
      await expect
        .poll(() =>
          card.evaluate((el) => [
            getComputedStyle(el).translate,
            getComputedStyle(el).scale,
          ]),
        )
        .toEqual(["0px 1px", "none"]);
      await touch("touchEnd");
    });
    expect(shift).toBeLessThan(0.001);
    await expect(page).toHaveURL(`${h.base}/w/${id}`);
    const pressed = (await recorded(page)).filter(
      (each) => each.kind === "transition" && each.on === "card",
    );
    expect(pressed.flatMap((each) => each.properties)).toContain("translate");
    expect(outsideTheRule(await recorded(page))).toEqual([]);
  },
);

test(
  "under a finger Home's TopBar Add Idea stands flat, as a Button does (ticket 873)",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    await workspaces(1);
    await page.goto(h.base);
    const add = page.getByRole("banner").getByRole("button", { name: "Add Idea" });
    await add.waitFor();
    await page.waitForTimeout(800);
    const box = await add.boundingBox();
    if (!box) throw new Error("no Add Idea");
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchEnd") =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: at.x, y: at.y }],
      });
    await touch("touchStart");
    // Past the `hover` timing a press would have drawn by now.
    await page.waitForTimeout(300);
    const held = await add.evaluate((el) => ({
      translate: getComputedStyle(el).translate,
      pressed: el.hasAttribute("data-decor-pressed"),
    }));
    await touch("touchEnd");
    expect(held).toEqual({ translate: "none", pressed: false });
    await expect(page.getByRole("dialog", { name: /Idea/ })).toBeVisible();
  },
);
