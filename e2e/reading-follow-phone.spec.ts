import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { FAKE_VIEWPORT, KEYBOARD } from "./fakeKeyboard.ts";
import {
  longestBlockDuring,
  type Motion,
  outsideTheRule,
  recorded,
  recordMotion,
  shiftDuring,
} from "./motion.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 234: at the end of the Reading view the conversation glides as Claude Code writes,
 * and the last words are never covered. At the end means within about a line; scrolled up,
 * the Owner's place holds as before (ticket 143).
 */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
  await page.addInitScript(FAKE_VIEWPORT);
});

test.afterEach(async () => {
  await h.close();
});

const reading = (page: Page) => page.getByRole("region", { name: "Reading view" });
const compose = (page: Page) => page.getByRole("form", { name: "Compose field" });
const reply = (page: Page, line: string) =>
  reading(page).getByText(`Made-up reply to: ${line}`, { exact: true });
const question = (page: Page, n: number) =>
  reading(page).getByText(`made-up question ${n}`, { exact: true });
const NOTE = "What you typed in the Terminal joins this message.";
const view = (page: Page, name: "Reading" | "Terminal") =>
  page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });

/** Sends `line` and waits for the stand-in to answer it in the terminal. */
async function send(page: Page, sessionId: string, line: string) {
  await h.send(sessionId, line);
  await expect(page.locator(".xterm-rows")).toContainText(
    line.startsWith("/transcript") ? "wrote transcript" : `got: ${line}`,
  );
}

/** Opens a Grill Session with a long conversation, in the Reading view at its end. */
async function openLong(page: Page): Promise<string> {
  const sessionId = await openGrillSession(h, page);
  await send(page, sessionId, "/transcript many");
  await view(page, "Reading").click();
  await expect(question(page, 45)).toBeInViewport();
  return sessionId;
}

/** Scrolls the Reading view to `above` px above the end, as the Owner's swipe would. */
async function scrollAboveEnd(page: Page, above: number | "half a screen") {
  await reading(page).evaluate((element, above) => {
    const by = above === "half a screen" ? element.clientHeight / 2 : above;
    element.scrollTop = element.scrollHeight - element.clientHeight - by;
  }, above);
  // The scroll is reported a frame later.
  await pause(150);
}

/** Waits until every animation in the Reading view has ended: its items' rises and its glides. */
async function risesLanded(page: Page) {
  await reading(page).evaluate((element) =>
    Promise.all(
      element
        .getAnimations({ subtree: true })
        .map((each) => each.finished.catch(() => {})),
    ),
  );
}

/** The glides the Reading view's turns ran: scripted transforms. */
const glides = (motion: Motion[]) =>
  motion.filter(
    (each) => each.kind === "script" && each.properties.includes("transform"),
  );

/** How far below where it lands a glide started, in px. */
const startedBelow = (glide: Motion) =>
  Number(/translateY\((-?[\d.]+)px\)/.exec(glide.from ?? "")?.[1] ?? Number.NaN);

/** How tall the conversation is laid out, glides aside. */
const laidOutHeight = (page: Page) =>
  reading(page).evaluate(
    (element) => (element.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0,
  );

/** Whether `locator` is wholly inside the Reading view's box. */
async function wholeInView(page: Page, locator: Locator) {
  const box = await locator.boundingBox();
  const frame = await reading(page).boundingBox();
  if (!box || !frame) return false;
  return box.y >= frame.y - 0.5 && box.y + box.height <= frame.y + frame.height + 0.5;
}

/**
 * The first item of a turn in view at the Reading view's top, and how far below that top it
 * is drawn (the page above the view can change as the keyboard opens).
 */
function topItem(page: Page) {
  return reading(page).evaluate((element) => {
    const top = element.getBoundingClientRect().top;
    const item = [...element.querySelectorAll("[data-turn] > *")].find(
      (each) => each.getBoundingClientRect().bottom > top,
    );
    return {
      text: item?.textContent ?? "",
      y: (item?.getBoundingClientRect().top ?? Number.NaN) - top,
    };
  });
}

test("at the end, a new turn glides into view by transform at open, shifting nothing", async ({
  page,
}) => {
  const sessionId = await openLong(page);
  const before = (await recorded(page)).length;

  const shift = await shiftDuring(page, async () => {
    await h.send(sessionId, "a turn that glides");
    await expect(reply(page, "a turn that glides")).toBeInViewport();
  });

  expect(shift).toBeLessThan(0.001);
  const motion = (await recorded(page)).slice(before);
  expect(outsideTheRule(motion)).toEqual([]);
  const glided = glides(motion);
  expect(glided.length).toBeGreaterThan(0);
  for (const glide of glided) expect(glide.durationMs).toBe(300);
  await expect
    .poll(() => wholeInView(page, reply(page, "a turn that glides")))
    .toBe(true);
});

test("within a line of the end, the view still follows", async ({ page }) => {
  const sessionId = await openLong(page);
  await scrollAboveEnd(page, 20);

  await h.send(sessionId, "a turn a little below");
  await expect(reply(page, "a turn a little below")).toBeInViewport();
});

test("where scroll positions are kept in whole pixels, as in WebKit, the place holds through many small moves (issue 519)", async ({
  page,
}) => {
  await openLong(page);
  await scrollAboveEnd(page, "half a screen");
  await risesLanded(page);
  // WebKit keeps a scroller's position in whole pixels, so a place set to 0.4 px past one lands
  // on it. Modelled here in any browser: the Reading view's scrollTop drops any fraction.
  await reading(page).evaluate((element) => {
    const native = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop");
    Object.defineProperty(element, "scrollTop", {
      configurable: true,
      get() {
        return native?.get?.call(this);
      },
      set(value: number) {
        native?.set?.call(this, Math.trunc(value));
      },
    });
  });
  const before = await topItem(page);

  // A turn above the place grows by 0.4 px at a time, as Markdown reflowing up there would.
  for (let step = 0; step < 8; step++) {
    await reading(page).evaluate((element) => {
      const top = element.getBoundingClientRect().top;
      const turns = [...element.querySelectorAll<HTMLElement>("[data-turn]")];
      const at = turns.findIndex((each) => each.getBoundingClientRect().bottom > top);
      const above = turns[at - 1];
      if (!above) throw new Error("no turn above the place");
      const grown = Number.parseFloat(above.style.paddingBottom || "0") + 0.4;
      above.style.paddingBottom = `${grown}px`;
      return new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
    });
  }

  const after = await topItem(page);
  expect(after.text).toBe(before.text);
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
});

test("half a screen up, what the Owner reads stays put as a turn lands", async ({
  page,
}) => {
  const sessionId = await openLong(page);
  await scrollAboveEnd(page, "half a screen");
  // The opening's items rise as they land (ticket 237); the place is read once they're at rest
  // (issue 325), as a slow runner can still be part way up 150 ms after the scroll.
  await risesLanded(page);
  const before = await topItem(page);

  await h.send(sessionId, "a turn while reading back");
  await expect(reply(page, "a turn while reading back")).toBeAttached();
  await pause(400);

  await expect(reply(page, "a turn while reading back")).not.toBeInViewport();
  const after = await topItem(page);
  expect(after.text).toBe(before.text);
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
});

test("scrolled up while the turns still rise, what the Owner reads stays put as a turn lands", async ({
  page,
}) => {
  // Each item rises 8 px as it lands (ticket 237). The Owner scrolls up while the opening's
  // items are still rising: held part way here, so the Owner's place is taken mid-rise.
  const sessionId = await openGrillSession(h, page);
  await send(page, sessionId, "/transcript many");
  await view(page, "Reading").click();
  await page.waitForFunction(
    () => {
      const rises = (
        document.querySelector('[aria-label="Reading view"]')?.getAnimations({
          subtree: true,
        }) ?? []
      ).filter((each) => each instanceof CSSAnimation);
      for (const each of rises) {
        each.pause();
        each.currentTime = 100;
      }
      return rises.length > 0;
    },
    null,
    { polling: "raf" },
  );
  await expect(question(page, 45)).toBeInViewport();
  await scrollAboveEnd(page, "half a screen");
  await reading(page).evaluate((element) => {
    for (const each of element.getAnimations({ subtree: true })) each.finish();
  });
  const before = await topItem(page);

  await h.send(sessionId, "a turn while reading back");
  await expect(reply(page, "a turn while reading back")).toBeAttached();
  await pause(400);

  await expect(reply(page, "a turn while reading back")).not.toBeInViewport();
  const after = await topItem(page);
  expect(after.text).toBe(before.text);
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
});

test("turns landing in quick succession each land in view, smoothly, and the glide lands home", async ({
  page,
}) => {
  const sessionId = await openLong(page);
  const before = (await recorded(page)).length;
  const height = await laidOutHeight(page);
  // Three, so that all of them fit an iPhone's Reading view with each reply's Copy (ticket 681).
  const lines = ["quick one", "quick two", "quick three"];

  const blocked = await longestBlockDuring(page, async () => {
    for (const line of lines) {
      await h.send(sessionId, line);
      await pause(80);
    }
    await expect(reply(page, "quick three")).toBeInViewport();
  });

  expect(blocked).toBeLessThan(100);
  await pause(400);
  for (const line of lines) await expect(reply(page, line)).toBeInViewport();
  const grew = (await laidOutHeight(page)) - height;
  const glided = glides((await recorded(page)).slice(before));
  expect(glided.length).toBeGreaterThan(0);
  for (const glide of glided) expect(startedBelow(glide)).toBeLessThanOrEqual(grew + 1);
  // Every glide has landed: the conversation is drawn where it is laid out.
  expect(
    await reading(page).evaluate(
      (element) => getComputedStyle(element.firstElementChild as Element).transform,
    ),
  ).toBe("none");
});

test("the note over the field never covers the last line, and moves nothing as it goes", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await send(page, sessionId, "/transcript many");
  await send(page, sessionId, "the last words");
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.type("half typed");
  await expect(page.locator(".xterm-rows")).toContainText("half typed");

  await view(page, "Reading").click();
  const note = compose(page).getByText(NOTE);
  await expect(note).toBeVisible();
  await expect(reply(page, "the last words")).toBeInViewport();
  await pause(400);
  const last = await reply(page, "the last words").boundingBox();
  const noteBox = await note.boundingBox();
  expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(
    (noteBox?.y ?? 0) + 0.5,
  );
  // Nor any of the latest turn, however its items are spaced.
  const turn = await reading(page).locator("[data-turn]").last().boundingBox();
  expect((turn?.y ?? 0) + (turn?.height ?? 0)).toBeLessThanOrEqual(
    (noteBox?.y ?? 0) + 0.5,
  );

  await compose(page).getByRole("textbox", { name: "Message" }).fill(" and the rest");
  const shift = await shiftDuring(page, async () => {
    await compose(page).getByRole("button", { name: "Send" }).click();
    await expect(note).toBeHidden();
  });
  expect(shift).toBeLessThan(0.001);
});

test("with reduced motion, following cross-fades rather than glides", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sessionId = await openLong(page);
  const before = (await recorded(page)).length;

  const shift = await shiftDuring(page, async () => {
    await h.send(sessionId, "a turn that fades");
    await expect(reply(page, "a turn that fades")).toBeInViewport();
  });

  expect(shift).toBeLessThan(0.001);
  // The context meter's fill, in the bar above, changes in place, which rule 8 lets keep its
  // slide; everything else that moved, the Reading view's items among them, only fades.
  const motion = (await recorded(page))
    .slice(before)
    .filter((each) => each.on !== "meter-indicator");
  expect(motion.filter((each) => each.kind === "script").length).toBeGreaterThan(0);
  for (const each of motion) {
    expect(each.properties).toEqual(["opacity"]);
    expect(each.durationMs).toBeGreaterThan(0);
  }
});

test("the keyboard opening keeps the latest turn in view at the end, and the place when scrolled up", async ({
  page,
}) => {
  const sessionId = await openLong(page);
  await send(page, sessionId, "read while typing");
  await expect(reply(page, "read while typing")).toBeInViewport();
  const height = await page.evaluate<number>("window.innerHeight");
  const message = compose(page).getByRole("textbox", { name: "Message" });

  await message.focus();
  await page.evaluate(
    `window.__viewport({ height: ${height - KEYBOARD}, offsetTop: 0 })`,
  );
  await expect.poll(() => wholeInView(page, reply(page, "read while typing"))).toBe(true);

  await page.evaluate(`window.__viewport({ height: ${height}, offsetTop: 0 })`);
  await message.blur();
  await pause(400);
  await scrollAboveEnd(page, "half a screen");
  const before = await topItem(page);
  await message.focus();
  await page.evaluate(
    `window.__viewport({ height: ${height - KEYBOARD}, offsetTop: 0 })`,
  );
  await pause(400);
  const after = await topItem(page);
  expect(after.text).toBe(before.text);
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
});
