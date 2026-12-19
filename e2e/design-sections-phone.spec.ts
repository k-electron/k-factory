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
        .filter(
          (each) =>
            each.timeline === document.timeline &&
            each.effect?.getComputedTiming().endTime !== Infinity,
        )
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
  // The parts draw just after the page crosses over, a long frame in CI's WebKit; a tap in it
  // was lost twice (issue 820). A tap before they draw has its own test (issue 407).
  await expect(
    heading(page, "3.10 Situational feedback and page notices"),
  ).toBeAttached();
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
  // Read until the browser's smooth scroll there has played out.
  await expect
    .poll(async () => Math.abs((await belowTheBar(page, target)) - home), {
      message: `where sections land at ${home}: ${await where(page)}, when tapped ${await page.evaluate(() => document.body.dataset.tapped)}`,
    })
    .toBeLessThan(2);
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

/** The page's content's scripted moves since `from`: going to a section makes none. */
const contentMoves = async (page: Page, from: number) =>
  (await recorded(page)).slice(from).filter((each) => each.on === "design-content");

/** How the page scrolls to a place: the browser's own smooth scrolling, or at once. */
const scrolling = (page: Page) =>
  page.locator("main").evaluate((main) => getComputedStyle(main).scrollBehavior);

test("going to a section is the browser's own smooth scroll, near or far (issue 759)", async ({
  page,
}) => {
  await openDesign(page);
  const home = await firstPlace(page);
  expect(await scrolling(page)).toBe("smooth");
  const from = (await recorded(page)).length;
  for (const name of ["1.1 Colour roles", "3.1 Navigation and wayfinding"]) {
    await stickyBar(page).getByRole("link", { name: "Sections" }).click();
    await expect(index(page)).toBeInViewport();
    await index(page).getByRole("link", { name }).click();
    const target = heading(page, name);
    await expect
      .poll(async () => Math.abs((await belowTheBar(page, target)) - home))
      .toBeLessThan(2);
  }
  // The last sections go as far as the page scrolls: below the bar, in view, as a browser's
  // own link within a page goes.
  await stickyBar(page).getByRole("link", { name: "Sections" }).click();
  await index(page).getByRole("link", { name: "3.12 Decoration" }).click();
  const last = heading(page, "3.12 Decoration");
  await expect(last).toBeInViewport();
  expect(await belowTheBar(page, last)).toBeGreaterThanOrEqual(0);
  expect(await contentMoves(page, from)).toEqual([]);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("under reduced motion, going to a section goes there at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openDesign(page);
  expect(await scrolling(page)).toBe("auto");
  await index(page).getByRole("link", { name: "1.2 Type" }).click();
  await expect(page).toHaveURL(/#1\.2$/);
  await expect(heading(page, "1.2 Type")).toBeInViewport();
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

test(
  "the parts stay put as the page finishes drawing on a slow phone: only the filter glides them",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    // A slow phone (WebKit under load did the same): Foundations' values fill in the render
    // after the parts draw, and the parts below it slid down from where they first drew. An
    // address the page went to meanwhile landed as far short as the slide had left to go.
    await page.addInitScript(() => {
      const slid: string[] = [];
      Object.assign(window, { __partsSlid: slid });
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        const part = this.getAttribute("data-glide");
        if (part?.startsWith("part:")) slid.push(part);
        return animate.apply(this, args);
      };
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 20 });
    await page.goto(`${h.base}/settings/design`);
    await expect(heading(page, "3.12 Decoration")).toBeAttached({ timeout: 20_000 });
    // Long enough for a second render on a slow phone.
    await page.waitForTimeout(1500);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });

    expect(
      await page.evaluate(
        () => (window as unknown as { __partsSlid: string[] }).__partsSlid,
      ),
    ).toEqual([]);
  },
);

test("the page lands at a section's address as it will stay: nothing above it grows afterwards", async ({
  page,
}) => {
  // Opened at an address, the page lands in the render that draws its parts. Foundations' values
  // fill in the render after, so a line that grew then pushed the section down past where it
  // landed, by the 290 px an iPhone, which doesn't hold the section in place, was left short.
  await page.addInitScript(() => {
    const landedOver: number[] = [];
    Object.assign(window, { __landedOver: landedOver });
    const scrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (...args) {
      const above = document.querySelector('[data-glide="part:1"]');
      landedOver.push(above?.getBoundingClientRect().height ?? Number.NaN);
      return scrollIntoView.apply(this, args);
    };
  });
  await page.goto(`${h.base}/settings/design#3.10`);
  await expect(
    heading(page, "3.10 Situational feedback and page notices"),
  ).toBeInViewport();
  const landedOver = await page.evaluate(
    () => (window as unknown as { __landedOver: number[] }).__landedOver,
  );
  const settled = await page
    .getByRole("heading", { level: 2, name: "1. Foundations" })
    .locator("..")
    .evaluate((part) => part.getBoundingClientRect().height);
  expect(landedOver).toEqual([settled]);
});
