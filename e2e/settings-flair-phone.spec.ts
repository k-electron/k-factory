import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { backdropContrast } from "./colour.ts";
import {
  longestBlockDuring,
  outsideTheRule,
  recorded,
  recordMotion,
  shiftDuring,
  shiftSinceLoad,
} from "./motion.ts";

/**
 * Ticket 246 (spec 238, ADR 0046): Settings' sections rise in on its first draw, a step apart,
 * and their titles take the Heading style. Nothing else on the page is decorated, and a save
 * starts no entrance. Phone first, Chromium only (design language 1.2, 1.6 and 3.12).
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

/** Settings' sections on each tab, top to bottom, by their titles (ticket 359). */
const TABS = {
  pipeline: ["Stages", "Flows"],
  "k-factory": ["Appearance", "Version", "Design", "Plan usage", "Sessions"],
} as const;
/** The Pipeline tab's, which Settings opens on the first time. */
const SECTIONS = TABS.pipeline;

const sections = (page: Page) => page.getByRole("main").getByRole("region");

/** The sections' entrances now running: what each runs, its delay and when it ends. */
const entrances = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) =>
        (animation.effect as KeyframeEffect).target?.matches(
          '[data-slot="settings-section"]',
        ),
      )
      .map((animation) => {
        const timing = animation.effect?.getComputedTiming();
        const target = (animation.effect as KeyframeEffect).target as Element;
        return {
          section: target.querySelector("h2")?.textContent,
          name: (animation as CSSAnimation).animationName,
          delay: Number(timing?.delay),
          endTime: Number(timing?.endTime),
          duration: Number(timing?.duration),
        };
      }),
  );

/** How many animations have run on Settings' sections since the page loaded. */
const sectionMotions = async (page: Page) =>
  (await recorded(page)).filter((each) => each.on === "settings-section").length;

/** Opens Settings and waits for its sections to be in place. */
async function settled(page: Page) {
  await page.goto(`${h.base}/settings`);
  await expect(sections(page)).toHaveCount(SECTIONS.length);
  await page.waitForTimeout(900);
}

for (const [scheme, tab] of [
  ["light", "pipeline"],
  ["dark", "k-factory"],
] as const) {
  test(`in ${scheme}, the ${tab} tab's sections rise in order and are in place within 700 ms`, async ({
    page,
  }) => {
    const titles = TABS[tab];
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${h.base}/settings?tab=${tab}`);
    await expect(sections(page)).toHaveCount(titles.length);
    const rises = await entrances(page);
    expect(rises.map((rise) => rise.section)).toEqual(titles);
    expect(rises.map((rise) => rise.name)).toEqual(
      Array(titles.length).fill("decor-rise"),
    );
    expect(rises.map((rise) => rise.delay)).toEqual(titles.map((_, step) => step * 40));
    for (const rise of rises) expect(rise.endTime).toBeLessThanOrEqual(700);
    await page.waitForTimeout(800);
    expect(await shiftSinceLoad(page)).toBeLessThan(0.001);
    expect(outsideTheRule(await recorded(page))).toEqual([]);

    // Nothing is laid over the page, so every title and line reads as it did.
    for (const section of await sections(page).all()) {
      const heading = section.getByRole("heading", { level: 2 });
      const { ratio, text, worst } = await backdropContrast(heading);
      expect(ratio, `${text} over ${worst}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const line of await page.getByRole("main").locator("section > div > p").all()) {
      const { ratio, text, worst } = await backdropContrast(line);
      expect(ratio, `${text} over ${worst}`).toBeGreaterThanOrEqual(4.5);
    }
  });
}

test("Settings' section titles take the Heading style, and the Stage editor's title the Title tracking", async ({
  page,
}) => {
  await settled(page);
  const headings = page.getByRole("main").getByRole("heading", { level: 2 });
  await expect(headings).toHaveText(SECTIONS);
  for (const heading of await headings.all()) {
    const style = await heading.evaluate((el) => {
      const computed = getComputedStyle(el);
      return {
        size: computed.fontSize,
        weight: computed.fontWeight,
        tracking: computed.letterSpacing,
      };
    });
    // Design language 1.2: Geist 16 px, medium, −0.01 em.
    expect(style).toEqual({ size: "16px", weight: "500", tracking: "-0.16px" });
  }

  // The Stage editor's title matches the Idea sheet's (ticket 243).
  await page
    .getByRole("list", { name: "Stages" })
    .getByRole("link", { name: /^Retro / })
    .click();
  const title = page.getByRole("dialog", { name: "Retro" }).getByRole("heading", {
    name: "Retro",
  });
  await expect(title).toBeVisible();
  expect(
    await title.evaluate((el) => {
      const computed = getComputedStyle(el);
      return (
        Number.parseFloat(computed.letterSpacing) / Number.parseFloat(computed.fontSize)
      );
    }),
  ).toBeCloseTo(-0.01, 4);
});

test("Settings' first draw shifts nothing and blocks no frame for long", async ({
  page,
}) => {
  await page.goto(h.base);
  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();
  const blocked = await longestBlockDuring(page, async () => {
    // Into Settings within the app: its first draw, watched from before it starts.
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(sections(page)).toHaveCount(SECTIONS.length);
    await page.waitForTimeout(800);
  });
  expect(blocked).toBeLessThan(100);
  expect(await shiftSinceLoad(page)).toBeLessThan(0.001);
  expect(await sectionMotions(page)).toBe(SECTIONS.length);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("editing a Stage's name and leaving the field saves it with no entrance", async ({
  page,
}) => {
  await settled(page);
  const rose = await sectionMotions(page);
  expect(rose).toBe(SECTIONS.length);

  await page
    .getByRole("list", { name: "Stages" })
    .getByRole("link", { name: /^Retro / })
    .click();
  const name = page
    .getByRole("dialog", { name: "Retro" })
    .getByRole("textbox", { name: "Name", exact: true });
  await name.fill("Look back");
  await name.blur();
  await eventually(async () =>
    expect((await h.state()).stages.some((stage) => stage.name === "Look back")).toBe(
      true,
    ),
  );
  await page.goBack();
  await expect(
    page.getByRole("list", { name: "Stages" }).getByRole("link", { name: /^Look back / }),
  ).toBeVisible();
  await page.waitForTimeout(300);
  expect(await sectionMotions(page)).toBe(rose);
  expect(await entrances(page)).toEqual([]);
});

test("a Flow's line saved on the page shifts nothing and starts no entrance", async ({
  page,
}) => {
  await settled(page);
  const rose = await sectionMotions(page);
  const field = page.getByRole("region", { name: "Flows" }).getByLabel("Small");
  const shift = await shiftDuring(page, async () => {
    await field.fill("A quick fix, no tickets");
    await field.blur();
    await eventually(async () =>
      expect((await h.state()).flows.find((f) => f.name === "Small")?.description).toBe(
        "A quick fix, no tickets",
      ),
    );
  });
  expect(shift).toBeLessThan(0.001);
  expect(await sectionMotions(page)).toBe(rose);
  expect(await entrances(page)).toEqual([]);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("under reduced motion the sections fade in together at close", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${h.base}/settings`);
  await expect(sections(page)).toHaveCount(SECTIONS.length);
  const fades = await entrances(page);
  expect(fades).toHaveLength(SECTIONS.length);
  for (const fade of fades)
    expect(fade).toEqual(
      expect.objectContaining({ name: "motion-fade-in", delay: 0, duration: 200 }),
    );
  await page.waitForTimeout(400);
  const moved = (await recorded(page)).filter((each) => each.on === "settings-section");
  expect(moved.map((each) => each.properties)).toEqual(
    Array(SECTIONS.length).fill(["opacity"]),
  );
  expect((await recorded(page)).filter((each) => each.durationMs === 0)).toEqual([]);
});

test("Settings' TopBar names k-factory under its title", async ({ page }) => {
  // Issue 398 (design language 3.1, principle 16): a place's subtitle says what it belongs to.
  await page.goto(`${h.base}/settings`);
  const bar = page.locator('[data-slot="topbar"]');
  const title = bar.getByRole("heading", { level: 1, name: "Settings" });
  await expect(title).toBeVisible();
  const subtitle = bar.getByText("k-factory", { exact: true });
  await expect(subtitle).toBeVisible();
  const [above, under] = [await title.boundingBox(), await subtitle.boundingBox()];
  expect(under?.y ?? 0).toBeGreaterThanOrEqual(
    (above?.y ?? 0) + (above?.height ?? 0) - 1,
  );
});
