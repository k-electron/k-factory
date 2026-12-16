import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { SPECIMEN_SECTIONS } from "../web/src/designLanguage.ts";
import { chromiumOnly, THROUGH_CDP, WHEEL } from "./engines.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";
import { pageChanged } from "./session.ts";

/**
 * Ticket 266: every section of Settings → Design has an address by its number, a heading that
 * links to it, and a row in the Sections index at the top of the page, which the sticky bar
 * reaches from anywhere. Going to a section replaces the address, so Back still leaves the page
 * in one step (principles 11, 12, 22; design language 3.1).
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

async function openDesign(page: Page) {
  await page.goto(`${h.base}/settings?tab=k-factory`);
  await page.getByRole("button", { name: "Show the design language" }).click();
  await expect(page).toHaveURL(`${h.base}/settings/design`);
  await expect(page.getByRole("heading", { level: 1, name: "Design" })).toBeVisible();
  // The heading is there as the page crosses over; a tap lands only once it has (ticket 189).
  await pageChanged(page);
}

const index = (page: Page) => page.getByRole("navigation", { name: "Sections" });

const heading = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true }).getByRole("heading", { level: 3 });

/** The bar that stays at the top of the page as it scrolls: Light and Dark, and Sections. */
const stickyBar = (page: Page) => page.locator('[data-slot="design-bar"]');

/** Where `what`'s top sits below the sticky bar's bottom, in px, once it stops moving. */
async function belowTheBar(page: Page, what: Locator): Promise<number> {
  const bar = await stickyBar(page).boundingBox();
  let last = Number.NaN;
  await expect
    .poll(async () => {
      const top = (await what.boundingBox())?.y ?? Number.NaN;
      const settled = Math.abs(top - last) < 0.5;
      last = top;
      return settled;
    })
    .toBe(true);
  return last - ((bar?.y ?? 0) + (bar?.height ?? 0));
}

/** Where the first section sits under the bar when the page opens: every section lands there. */
async function firstPlace(page: Page): Promise<number> {
  return belowTheBar(page, index(page));
}

test("opening a section's address shows its heading at the top, under the sticky bar", async ({
  page,
}, testInfo) => {
  await page.goto(`${h.base}/settings/design`);
  const home = await firstPlace(page);
  await page.goto(`${h.base}/settings/design#3.10`);
  const target = heading(page, "3.10 Situational feedback and page notices");
  await expect(target).toBeVisible();
  expect(Math.abs((await belowTheBar(page, target)) - home)).toBeLessThan(2);
  await testInfo.attach("3.10 opened by its address", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
});

test("opening a section's address moves only the page's content: the TopBar and bar stay put", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);
  // Everything drawn and done moving before the address changes: while the folder picker
  // example's rows fade in, they hold what a screen reader alone reads of them.
  await expect(page.getByText("Alpha app")).toBeAttached();
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((each) => each.effect?.getComputedTiming().endTime !== Infinity)
        .map((each) => each.finished),
    ),
  );
  const before = await stickyBar(page).boundingBox();
  await page.goto(`${h.base}/settings/design#3.11`);
  await expect(heading(page, "3.11 Picking a folder on the Host")).toBeInViewport();
  await expect(page.getByRole("heading", { level: 1, name: "Design" })).toBeInViewport();
  expect((await stickyBar(page).boundingBox())?.y).toBe(before?.y);
  expect(await page.evaluate(() => document.scrollingElement?.scrollTop)).toBe(0);
});

test("the Sections index lists every section by part, each a link to its address", async ({
  page,
}, testInfo) => {
  await openDesign(page);
  const links = index(page).getByRole("link");
  await expect(links).toHaveCount(SPECIMEN_SECTIONS.length);
  for (const [at, section] of SPECIMEN_SECTIONS.entries()) {
    await expect(links.nth(at)).toHaveAccessibleName(`${section.number} ${section.name}`);
    await expect(links.nth(at)).toHaveAttribute("href", `#${section.number}`);
  }
  for (const part of ["Foundations", "Components", "Patterns"])
    await expect(index(page).getByRole("list", { name: part })).toBeVisible();
  // It opens the page: the first screen shows it, under the bar.
  await expect(index(page)).toBeInViewport();
  await testInfo.attach("the Sections index", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
});

test("choosing 3.2 in the Sections index brings it into view and puts it in the address", async ({
  page,
}, testInfo) => {
  await openDesign(page);
  const home = await firstPlace(page);
  const filter = index(page).getByRole("textbox", { name: "Filter" });
  await filter.fill("3.2");
  const links = index(page).getByRole("link");
  await expect(links).toHaveCount(1);
  await testInfo.attach("filtered to 3.2", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  const shift = await shiftDuring(page, () =>
    links.getByText("3.2 Status and notices").click(),
  );
  await expect(page).toHaveURL(`${h.base}/settings/design#3.2`);
  const target = heading(page, "3.2 Status and notices");
  await expect(target).toBeInViewport();
  expect(Math.abs((await belowTheBar(page, target)) - home)).toBeLessThan(2);
  expect(shift).toBeLessThan(0.001);
  await testInfo.attach("3.2 in view", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
});

test("a filter that matches nothing says so, keeps its field in place, and the page below glides up", async ({
  page,
}) => {
  // Issue 398: the index flows with the page, so a filter shortens it; what was below slides up
  // by transform rather than jumping (design language 1.6, rules 3 and 4).
  await openDesign(page);
  const filter = index(page).getByRole("textbox", { name: "Filter" });
  const below = page.getByRole("heading", { level: 2, name: "1. Foundations" });
  const field = await filter.boundingBox();
  const before = await below.boundingBox();
  const shift = await shiftDuring(page, () => filter.fill("toast"));
  await expect(index(page)).toContainText("No sections match “toast”.");
  await expect(index(page).getByRole("link")).toHaveCount(0);
  expect(shift).toBeLessThan(0.001);
  expect((await filter.boundingBox())?.y).toBe(field?.y);
  expect((await below.boundingBox())?.y ?? 0).toBeLessThan((before?.y ?? 0) - 200);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test(
  "the Sections index flows with the page: no scroller of its own, every row whole, and a swipe on it moves the page",
  chromiumOnly(WHEEL),
  async ({ page }) => {
    // Issue 398 (design language 2.4): vertical scroll belongs to the page.
    await openDesign(page);
    const nav = index(page);
    expect(
      await nav.evaluate((el) =>
        [el, ...el.querySelectorAll("*")].some(
          (each) =>
            /auto|scroll/.test(getComputedStyle(each).overflowY) &&
            each.scrollHeight > each.clientHeight,
        ),
      ),
    ).toBe(false);
    const box = await nav.boundingBox();
    for (const row of await nav.getByRole("link").all()) {
      const at = await row.boundingBox();
      expect(at?.y ?? 0).toBeGreaterThanOrEqual(box?.y ?? 0);
      expect((at?.y ?? 0) + (at?.height ?? 0)).toBeLessThanOrEqual(
        (box?.y ?? 0) + (box?.height ?? 0) + 0.5,
      );
    }
    const main = page.getByRole("main");
    const rows = nav.getByRole("list").first();
    const rowsAt = await rows.boundingBox();
    await page.mouse.move(
      (rowsAt?.x ?? 0) + (rowsAt?.width ?? 0) / 2,
      (rowsAt?.y ?? 0) + 40,
    );
    await page.mouse.wheel(0, 400);
    await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBeGreaterThan(200);
  },
);

test("Back after going to sections leaves the Design page in one step, as Up does", async ({
  page,
}) => {
  await openDesign(page);
  // A tap while the page change still crosses over goes to neither page (ticket 189, issue 555).
  expect(await page.locator("html[data-page-move]").count()).toBe(0);
  const entries = () => page.evaluate<number>("history.length");
  const opened = await entries();
  await index(page).getByRole("link", { name: "3.10 Situational feedback" }).click();
  await expect(page).toHaveURL(/#3\.10$/);
  await stickyBar(page).getByRole("link", { name: "Sections" }).click();
  await expect(page).toHaveURL(/#sections$/);
  await index(page).getByRole("link", { name: "1.6 Motion" }).click();
  await expect(page).toHaveURL(/#1\.6$/);
  expect(await entries()).toBe(opened);
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/settings?tab=k-factory`);
  await expect(
    page.getByRole("button", { name: "Show the design language" }),
  ).toBeVisible();

  // Up still goes back rather than forward once a section is in the address.
  await page.getByRole("button", { name: "Show the design language" }).click();
  await pageChanged(page);
  await index(page).getByRole("link", { name: "2.3 Choosing and acting" }).click();
  await expect(page).toHaveURL(/#2\.3$/);
  await page.getByRole("button", { name: "Up", exact: true }).click();
  await expect(page).toHaveURL(`${h.base}/settings?tab=k-factory`);
  expect(await entries()).toBe(opened);
});

test("Sections in the sticky bar goes back to the index from deep in the page", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design#3.11`);
  await expect(heading(page, "3.11 Picking a folder on the Host")).toBeInViewport();
  await expect(index(page)).not.toBeInViewport();
  await stickyBar(page).getByRole("link", { name: "Sections" }).click();
  await expect(index(page)).toBeInViewport();
  await expect(index(page).getByRole("textbox", { name: "Filter" })).not.toBeFocused();
});

test("a section's heading links to its own address", async ({ page }) => {
  await page.goto(`${h.base}/settings/design#1.6`);
  const link = heading(page, "1.6 Motion").getByRole("link", { name: "1.6 Motion" });
  await expect(link).toHaveAttribute("href", "#1.6");
  await page.goto(`${h.base}/settings/design`);
  const home = await firstPlace(page);
  await page.evaluate(() => document.querySelector("main")?.scrollBy(0, 1200));
  const target = heading(page, "1.3 Space, density and layout");
  // How far the page could scroll as the tap landed, for a landing that misses (issue 686).
  await page.evaluate(() =>
    addEventListener(
      "click",
      () => {
        const main = document.querySelector("main");
        document.body.dataset.tapped = JSON.stringify({
          scrollHeight: main?.scrollHeight,
          sections: document.querySelectorAll("section[id]").length,
        });
      },
      { capture: true, once: true },
    ),
  );
  await target.getByRole("link").click();
  await expect(page).toHaveURL(/#1\.3$/);
  // Measured once the glide there has played out: two reads alike mid-glide aren't a landing.
  await contentStill(page);
  const landed = await belowTheBar(page, target);
  expect(
    Math.abs(landed - home),
    `landed ${landed} px below the bar, where sections land at ${home}: ${await where(page)}, when tapped ${await page.evaluate(() => document.body.dataset.tapped)}`,
  ).toBeLessThan(2);
});

/** How the page is scrolled and drawn now, for a landing that misses. */
const where = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector("main");
    const content = document.querySelector('[data-slot="design-content"]');
    const bar = document
      .querySelector('[data-slot="design-bar"]')
      ?.getBoundingClientRect();
    return JSON.stringify({
      scrollTop: main?.scrollTop,
      scrollHeight: main?.scrollHeight,
      clientHeight: main?.clientHeight,
      windowY: window.scrollY,
      barTop: bar?.top,
      barBottom: bar?.bottom,
      transform: content && getComputedStyle(content).transform,
      sections: document.querySelectorAll("section[id]").length,
      focused: document.activeElement?.textContent?.slice(0, 40),
    });
  });

/** The scripted moves of the page's content since `from`. */
const contentMoves = async (page: Page, from: number) =>
  (await recorded(page)).slice(from).filter((each) => each.on === "design-content");

/**
 * Once the page's content has stopped moving: the glide it is playing has played out. Going on
 * sooner, a tap can land before the glide has drawn a frame, while the content is still drawn
 * where it was; going back there then rightly moves nothing (ticket 307).
 */
const contentStill = (page: Page) =>
  page.locator('[data-slot="design-content"]').evaluate(async (content) => {
    await Promise.all(content.getAnimations().map((each) => each.finished));
  });

test("a near section glides there by transform at open, a far one cross-fades", async ({
  page,
}) => {
  // Near and far are counted in screens, and on an iPhone's shorter screen the index alone is
  // more than the glide's reach, so this takes a Pixel 7's screen, where 1.1 is near.
  await page.setViewportSize({ width: 412, height: 839 });
  await openDesign(page);
  let from = (await recorded(page)).length;
  await index(page).getByRole("link", { name: "1.1 Colour roles" }).click();
  await expect
    .poll(() => contentMoves(page, from))
    .toEqual([expect.objectContaining({ properties: ["transform"], durationMs: 300 })]);
  // At 1.1 before going back up, as the Owner would be, so the way back is a glide of its own.
  await contentStill(page);

  from = (await recorded(page)).length;
  await stickyBar(page).getByRole("link", { name: "Sections" }).click();
  await index(page)
    .getByRole("link", { name: "3.11 Picking a folder on the Host" })
    .click();
  // The glide back up to the index, then the cross-fade's two halves: out, and in.
  await expect.poll(async () => (await contentMoves(page, from)).length).toBe(3);
  const far = (await contentMoves(page, from)).slice(-2);
  expect(far).toEqual([
    expect.objectContaining({ properties: ["opacity"], durationMs: 200 }),
    expect.objectContaining({ properties: ["opacity"], durationMs: 300 }),
  ]);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("under reduced motion, going to a section only fades", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openDesign(page);
  const from = (await recorded(page)).length;
  await index(page).getByRole("link", { name: "1.2 Type" }).click();
  await expect(page).toHaveURL(/#1\.2$/);
  await expect.poll(async () => (await contentMoves(page, from)).length).toBe(2);
  for (const move of await contentMoves(page, from))
    expect(move.properties).toEqual(["opacity"]);
});

test("going to a section carries the keyboard on from its heading, and the index takes none", async ({
  page,
}) => {
  await openDesign(page);
  const filter = index(page).getByRole("textbox", { name: "Filter" });
  await filter.fill("motion");
  await filter.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#1\.6$/);
  const motion = heading(page, "1.6 Motion").getByRole("link");
  await expect(motion).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(motion).not.toBeFocused();
  await expect(index(page).getByRole("link").first()).not.toBeFocused();

  await stickyBar(page).getByRole("link", { name: "Sections" }).click();
  await expect(page).toHaveURL(/#sections$/);
  await expect(filter).not.toBeFocused();
});

test(
  "an address that changes before its part has drawn still lands there (issue 509)",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    // A slow phone, as in issue 407, but the address itself changes (a shared link opened
    // while the page shows, or Forward to one): the part it names hasn't drawn yet.
    const cdp = await page.context().newCDPSession(page);
    await page.goto(`${h.base}/settings?tab=k-factory`);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 20 });
    await page.getByRole("button", { name: "Show the design language" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Design" })).toBeVisible();
    await page.evaluate(() => {
      window.location.hash = "3.12";
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });

    await expect(heading(page, "3.12 Decoration")).toBeInViewport();
  },
);

test(
  "a section chosen in the index before its part has drawn still opens (issue 407)",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    // A slow phone: the parts below the first screen draw one by one in the background (ticket
    // 284), and the Owner can tap the index before the last has drawn.
    const cdp = await page.context().newCDPSession(page);
    await page.goto(`${h.base}/settings?tab=k-factory`);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 20 });
    await page.getByRole("button", { name: "Show the design language" }).click();
    await index(page).getByRole("link", { name: "3.12 Decoration" }).click();
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });

    await expect(page).toHaveURL(/#3\.12$/);
    await expect(heading(page, "3.12 Decoration")).toBeInViewport();
  },
);
