import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { FAKE_VIEWPORT } from "./fakeKeyboard.ts";
import { lines, NARROW_PHONE } from "./lines.ts";
import {
  type Motion,
  outsideTheRule,
  recorded,
  recordMotion,
  shiftDuring,
} from "./motion.ts";
import { openGrillSession } from "./session.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

/**
 * Ticket 235: scrolled up in the Reading view, Go to latest brings the Owner back to the
 * latest turn in one tap, saying when new turns are below, and a Send that works does the
 * same, so the Owner's own message lands in view. It glides when the latest turn is near and
 * cross-fades when it is far; then the view follows again.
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
const message = (page: Page) => compose(page).getByRole("textbox", { name: "Message" });
const reply = (page: Page, line: string) =>
  reading(page).getByText(`Made-up reply to: ${line}`, { exact: true });
const question = (page: Page, n: number) =>
  reading(page).getByText(`made-up question ${n}`, { exact: true });
const goToLatest = (page: Page) => page.getByRole("button", { name: /^Go to latest/ });
const newTurnsBelow = (page: Page) =>
  page.getByRole("status").filter({ hasText: "New turns below" });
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
  await pause(400);
  return sessionId;
}

/** Scrolls the Reading view to `screens` screens above the end, as the Owner's swipe would. */
async function scrollAboveEnd(page: Page, screens: number) {
  await reading(page).evaluate((element, screens) => {
    element.scrollTop =
      element.scrollHeight - element.clientHeight - element.clientHeight * screens;
  }, screens);
  // The scroll is reported a frame later.
  await pause(150);
}

/** Scrolls the Reading view to `px` px above the end. */
async function scrollPxAboveEnd(page: Page, px: number) {
  await reading(page).evaluate((element, px) => {
    element.scrollTop = element.scrollHeight - element.clientHeight - px;
  }, px);
  await pause(150);
}

/** The scripted moves of the conversation: the glides and cross-fades of the Reading view. */
const scripted = (motion: Motion[]) => motion.filter((each) => each.kind === "script");

/** Whether `locator` is wholly inside the Reading view's box. */
async function wholeInView(page: Page, locator: Locator) {
  const box = await locator.boundingBox();
  const frame = await reading(page).boundingBox();
  if (!box || !frame) return false;
  return box.y >= frame.y - 0.5 && box.y + box.height <= frame.y + frame.height + 0.5;
}

/** The first item of a turn in view at the Reading view's top, and how far down it is drawn. */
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

/** Counts each time the status's words change to "New turns below": what a reader announces. */
async function countAnnouncements(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __said: number };
    w.__said = 0;
    let last = "";
    const check = () => {
      const now = [...document.querySelectorAll('[role="status"]')].some(
        (each) => each.textContent?.trim() === "New turns below",
      );
      const words = now ? "New turns below" : "";
      if (words && words !== last) w.__said += 1;
      last = words;
    };
    check();
    new MutationObserver(check).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  return () => page.evaluate(() => (window as unknown as { __said: number }).__said);
}

test("Go to latest shows once the end is more than half a screen away, shifting nothing", async ({
  page,
}) => {
  await openLong(page);
  await expect(goToLatest(page)).toHaveCount(0);

  await scrollAboveEnd(page, 0.25);
  await pause(400);
  await expect(goToLatest(page)).toHaveCount(0);

  const shift = await shiftDuring(page, async () => {
    await scrollAboveEnd(page, 1);
    await expect(goToLatest(page)).toBeVisible();
  });
  expect(shift).toBeLessThan(0.001);
  await expect(goToLatest(page)).toHaveAccessibleName("Go to latest");
  // A target the thumb can hit (principle 19, design language 1.4), in the lower right.
  const box = await goToLatest(page).boundingBox();
  const frame = await reading(page).boundingBox();
  expect(tapLength(box?.height)).toBeGreaterThanOrEqual(TAP_TARGET);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeGreaterThan((frame?.width ?? 0) * 0.75);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(
    (frame?.y ?? 0) + (frame?.height ?? 0),
  );
  expect(box?.y ?? 0).toBeGreaterThan((frame?.y ?? 0) + (frame?.height ?? 0) * 0.75);
  // Outline, so Send stays the view's one default Button (design language 3.4).
  await expect(goToLatest(page)).toHaveAttribute("data-variant", "outline");
  // It comes after the conversation and before the Compose field.
  await goToLatest(page).focus();
  await page.keyboard.press("Tab");
  await expect(message(page)).toBeFocused();
});

test("a turn landing while scrolled up a little lights Go to latest and says so once", async ({
  page,
}) => {
  const sessionId = await openLong(page);
  await scrollPxAboveEnd(page, 100);
  await expect(goToLatest(page)).toHaveCount(0);
  const said = await countAnnouncements(page);

  await h.send(sessionId, "a turn below");
  await expect(goToLatest(page)).toHaveAccessibleName("Go to latest, new turns below");
  await expect(newTurnsBelow(page)).toHaveCount(1);
  await expect(reply(page, "a turn below")).not.toBeInViewport();

  await send(page, sessionId, "another turn below");
  await expect(reply(page, "another turn below")).toBeAttached();
  await pause(300);
  expect(await said()).toBe(1);
  // No count (principle 3).
  await expect(goToLatest(page)).not.toContainText(/\d/);
});

test("from a screen up, a tap glides to the latest turn by transform, then the view follows", async ({
  page,
}) => {
  const sessionId = await openLong(page);
  await send(page, sessionId, "the latest");
  await expect(reply(page, "the latest")).toBeInViewport();
  await scrollAboveEnd(page, 1);
  await expect(goToLatest(page)).toBeVisible();
  const before = (await recorded(page)).length;

  const shift = await shiftDuring(page, async () => {
    await goToLatest(page).click();
    await expect(reply(page, "the latest")).toBeInViewport();
  });

  expect(shift).toBeLessThan(0.001);
  const motion = (await recorded(page)).slice(before);
  expect(outsideTheRule(motion)).toEqual([]);
  const moves = scripted(motion);
  expect(moves.length).toBeGreaterThan(0);
  for (const move of moves) expect(move.properties).toEqual(["transform"]);
  await expect.poll(() => wholeInView(page, reply(page, "the latest"))).toBe(true);
  await expect(goToLatest(page)).toHaveCount(0);

  await h.send(sessionId, "followed after");
  await expect(reply(page, "followed after")).toBeInViewport();
});

test("from the conversation's first page, a tap cross-fades to the latest turn", async ({
  page,
}) => {
  const sessionId = await openLong(page);
  await send(page, sessionId, "far below");
  await expect(reply(page, "far below")).toBeInViewport();
  await reading(page).evaluate((element) => {
    element.scrollTop = 0;
  });
  await pause(400);
  await expect(goToLatest(page)).toBeVisible();
  const above = reading(page).locator("[data-turn]").first();
  const loadedAbove = (await above.textContent()) ?? "";
  const before = (await recorded(page)).length;

  await goToLatest(page).click();
  await expect(reply(page, "far below")).toBeInViewport();
  await pause(600);

  const moves = scripted((await recorded(page)).slice(before));
  expect(moves.length).toBeGreaterThan(0);
  for (const move of moves) expect(move.properties).toEqual(["opacity"]);
  await expect.poll(() => wholeInView(page, reply(page, "far below"))).toBe(true);
  // Turns loaded above stay.
  await expect(above).toHaveText(loadedAbove);
  await expect(goToLatest(page)).toHaveCount(0);
});

test("Send while scrolled up brings the Owner's message and its reply into view; a failed one stays put", async ({
  page,
}) => {
  await openLong(page);
  await scrollAboveEnd(page, 1);
  const before = await topItem(page);

  await page.route("**/api/sessions/*/messages", (route) => route.abort());
  await message(page).fill("not sent");
  await compose(page).getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await pause(400);
  const after = await topItem(page);
  expect(after.text).toBe(before.text);
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);

  await page.unroute("**/api/sessions/*/messages");
  await message(page).fill("my own words");
  await compose(page).getByRole("button", { name: "Send" }).click();
  await expect(reading(page).getByText("my own words", { exact: true })).toBeInViewport();
  await expect(reply(page, "my own words")).toBeInViewport();
  await expect.poll(() => wholeInView(page, reply(page, "my own words"))).toBe(true);
});

test("reaching the end by swiping hides Go to latest and clears new turns below", async ({
  page,
}) => {
  const sessionId = await openLong(page);
  await scrollAboveEnd(page, 1);
  await send(page, sessionId, "waiting below");
  await expect(goToLatest(page)).toHaveAccessibleName("Go to latest, new turns below");

  await scrollPxAboveEnd(page, 0);
  await expect(goToLatest(page)).toHaveCount(0);
  await expect(newTurnsBelow(page)).toHaveCount(0);

  await scrollAboveEnd(page, 1);
  await expect(goToLatest(page)).toHaveAccessibleName("Go to latest");
});

test("with reduced motion, near and far both cross-fade, by opacity longer than 0 ms", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sessionId = await openLong(page);
  await send(page, sessionId, "near");
  await expect(reply(page, "near")).toBeInViewport();

  for (const scroll of ["near", "far"] as const) {
    if (scroll === "near") await scrollAboveEnd(page, 1);
    else
      await reading(page).evaluate((element) => {
        element.scrollTop = 0;
      });
    await pause(400);
    await expect(goToLatest(page)).toBeVisible();
    const before = (await recorded(page)).length;

    await goToLatest(page).click();
    await expect(reply(page, "near")).toBeInViewport();
    await pause(600);

    const motion = (await recorded(page))
      .slice(before)
      .filter((each) => each.on !== "meter-indicator");
    expect(scripted(motion).length).toBeGreaterThan(0);
    for (const each of motion) {
      expect(each.properties).toEqual(["opacity"]);
      expect(each.durationMs).toBeGreaterThan(0);
    }
  }
});

test("in the dark Appearance, the dot and glow show and the words read at 4.5:1", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  const sessionId = await openLong(page);
  await scrollPxAboveEnd(page, 100);
  await h.send(sessionId, "new in the dark");
  await expect(goToLatest(page)).toHaveAccessibleName("Go to latest, new turns below");
  await pause(400);

  const shown = await goToLatest(page).evaluate((button) => {
    /** A computed colour as sRGB 0 to 255, through a canvas, whatever space it is written in. */
    const rgb = (colour: string) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d") as CanvasRenderingContext2D;
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    };
    const luminance = (colour: string) => {
      const [r = 0, g = 0, b = 0] = rgb(colour).map((c) => {
        const s = c / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const text = luminance(getComputedStyle(button).color);
    const back = luminance(getComputedStyle(button).backgroundColor);
    const dot = button.querySelector("[data-new-dot]");
    const glow = button.parentElement?.querySelector("[data-new-glow]");
    return {
      contrast: (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05),
      dot: dot ? Number(getComputedStyle(dot).opacity) : 0,
      glow: glow ? Number(getComputedStyle(glow).opacity) : 0,
      glowShadow: glow ? getComputedStyle(glow).boxShadow : "none",
      dotColour: dot ? rgb(getComputedStyle(dot).backgroundColor) : [],
      primary: rgb(
        getComputedStyle(document.documentElement).getPropertyValue("--primary"),
      ),
    };
  });
  expect(shown.contrast).toBeGreaterThanOrEqual(4.5);
  expect(shown.dot).toBe(1);
  expect(shown.dotColour).toEqual(shown.primary);
  expect(shown.glow).toBe(1);
  expect(shown.glowShadow).not.toBe("none");
});

test("Waiting's notice at the top and Go to latest at the bottom both show, apart", async ({
  page,
}) => {
  const sessionId = await openLong(page);
  await scrollAboveEnd(page, 1);
  await h.send(sessionId, "/ask");
  const notice = page
    .getByRole("status")
    .filter({ hasText: "Claude Code is asking something" });
  await expect(notice).toBeVisible();
  await expect(goToLatest(page)).toBeVisible();
  const top = await notice.boundingBox();
  const bottom = await goToLatest(page).boundingBox();
  expect((top?.y ?? 0) + (top?.height ?? 0)).toBeLessThan(bottom?.y ?? 0);
});

test("Go to latest floats 12 px in from the column's edge and 12 px above the note over the field", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await send(page, sessionId, "/transcript many");
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.type("half typed");
  await expect(page.locator(".xterm-rows")).toContainText("half typed");
  await view(page, "Reading").click();
  const note = compose(page).getByText(
    "What you typed in the Terminal joins this message.",
  );
  await expect(note).toBeVisible();
  await expect(question(page, 45)).toBeInViewport();

  await scrollAboveEnd(page, 1);
  await expect(goToLatest(page)).toBeVisible();
  await pause(400);
  const box = await goToLatest(page).boundingBox();
  const noteBox = await note.boundingBox();
  const column = await reading(page).locator("[data-turn]").last().boundingBox();
  // Above the note's top, never over it, about 12 px clear (design language 3.8); the note
  // overlaps the field's own top border by a pixel.
  const clear = (noteBox?.y ?? 0) - ((box?.y ?? 0) + (box?.height ?? 0));
  expect(clear).toBeGreaterThanOrEqual(11.5);
  expect(clear).toBeLessThanOrEqual(13.5);
  // 12 px in from the reading column's right edge.
  const columnRight = (column?.x ?? 0) + (column?.width ?? 0) + 12;
  expect(columnRight - ((box?.x ?? 0) + (box?.width ?? 0))).toBeCloseTo(12, 0);
});

test("on a 360 px phone the note over the field keeps to one line, and Go to latest clears it", async ({
  page,
}) => {
  // Ticket 639: on an iPhone 14 (390 px) the note wrapped to two lines, taller than the room kept
  // for it, and Go to latest stood over it.
  await page.setViewportSize(NARROW_PHONE);
  const sessionId = await openGrillSession(h, page);
  await send(page, sessionId, "/transcript many");
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.type("half typed");
  await expect(page.locator(".xterm-rows")).toContainText("half typed");
  await view(page, "Reading").click();
  const note = compose(page).locator("p").filter({ hasText: "this message" });
  await expect(note).toBeVisible();
  expect(await lines(note)).toBe(1);
  // The conversation has drawn to its end before the swipe up, else following it undoes the swipe.
  await expect(question(page, 45)).toBeInViewport();

  await scrollAboveEnd(page, 1);
  await expect(goToLatest(page)).toBeVisible();
  await pause(400);
  const box = await goToLatest(page).boundingBox();
  const noteBox = await note.boundingBox();
  expect((noteBox?.y ?? 0) - ((box?.y ?? 0) + (box?.height ?? 0))).toBeGreaterThanOrEqual(
    11.5,
  );
});
