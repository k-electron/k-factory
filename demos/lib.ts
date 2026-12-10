/**
 * Helpers for feature demos: each demo drives the real app in Playwright (see
 * demos/playwright.config.ts) and calls out the feature with a ring, a caption and a tap mark
 * drawn by demos/overlay.js. The overlay never takes a tap, so every step is a real one.
 * It is called through string expressions because this tsconfig has no DOM types.
 */
import { resolve } from "node:path";
import type { Locator, Page } from "@playwright/test";

const OVERLAY = resolve("demos/overlay.js");

/**
 * Which build a demo is recording: "after" is this branch, "before" the build that
 * `pnpm demo --before <ref>` made from an earlier commit, for a side-by-side comparison. A demo
 * that runs on both drives the same steps and skips only what the earlier build lacks.
 */
export const side: "before" | "after" =
  process.env.DEMO_SIDE === "before" ? "before" : "after";

/** The web build the harness serves: this branch's, or the earlier one for "before". */
export const webDir = () => process.env.DEMO_WEB_DIR ?? resolve("dist/web");

/** How long a viewer gets to read a caption. */
const READ_MS = 2600;

const wait = (page: Page, ms: number) => page.waitForTimeout(ms);

export async function installOverlay(page: Page) {
  // In a before/after recording, each side wears a label so the comparison reads on its own.
  if (process.env.DEMO_SIDE)
    await page.addInitScript(`window.__demoSide = ${JSON.stringify(side)}`);
  await page.addInitScript({ path: OVERLAY });
}

/** A full-screen title between chapters. */
export async function chapter(page: Page, heading: string, sub: string) {
  await page.evaluate(
    `window.__demo.card(${JSON.stringify(heading)}, ${JSON.stringify(sub)})`,
  );
  await wait(page, READ_MS);
  await page.evaluate("window.__demo.clear()");
}

/** Brings `target` into view and returns where it is on screen. */
async function onScreen(target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error(`${target} is not on screen`);
  return box;
}

/** Rings `target` and shows `caption` beside it, then clears. */
export async function spotlight(target: Locator, caption: string, ms = READ_MS) {
  const page = target.page();
  const box = await onScreen(target);
  await page.evaluate(
    `window.__demo.spot(${JSON.stringify(box)}, ${JSON.stringify(caption)})`,
  );
  await wait(page, ms);
  await page.evaluate("window.__demo.clear()");
}

/** Marks the tap on screen, then taps for real. */
export async function tap(target: Locator, options: { force?: boolean } = {}) {
  const page = target.page();
  const box = await onScreen(target);
  await page.evaluate(
    `window.__demo.tap(${box.x + box.width / 2}, ${box.y + box.height / 2})`,
  );
  await wait(page, 250);
  await target.click(options);
  await wait(page, 700);
}

/** Types like a person, so the viewer can follow. */
export async function typeInto(target: Locator, text: string) {
  await target.click();
  await target.pressSequentially(text, { delay: 45 });
  await wait(target.page(), 400);
}

/**
 * Drags one finger down the middle of `target` by `distance` CSS pixels (negative drags up)
 * over about `ms`, through the browser's own touch input. A slow drag marks the finger as it
 * goes; a fast one marks only where it lands, so the marks don't slow the flick.
 */
export async function swipe(target: Locator, distance: number, ms: number) {
  const page = target.page();
  const box = await onScreen(target);
  const x = box.x + box.width / 2;
  const start = distance > 0 ? box.y + 60 : box.y + box.height - 60;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  const steps = Math.max(4, Math.round(ms / 40));
  const slow = ms >= 400;
  await page.evaluate(`window.__demo.tap(${x}, ${start})`);
  await touch("touchStart", start);
  for (let step = 1; step <= steps; step++) {
    const y = start + (distance * step) / steps;
    await touch("touchMove", y);
    if (slow) await page.evaluate(`window.__demo.tap(${x}, ${y})`);
    await wait(page, ms / steps);
  }
  await touch("touchEnd", start + distance);
  await cdp.detach();
}

/**
 * Holds one finger on `from` until the chip lifts, carries it to `to` and holds it there for
 * `ms` with `caption` beside it, then lifts the finger: a long-press drag (#96).
 */
export async function holdAndDrag(
  from: Locator,
  to: Locator,
  caption: string,
  ms = READ_MS,
) {
  const page = from.page();
  const a = await onScreen(from);
  const b = await onScreen(to);
  const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
  const end = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  await page.evaluate(`window.__demo.tap(${start.x}, ${start.y})`);
  await touch("touchStart", start.x, start.y);
  await wait(page, 600);
  const steps = 20;
  for (let step = 1; step <= steps; step++) {
    const x = start.x + ((end.x - start.x) * step) / steps;
    const y = start.y + ((end.y - start.y) * step) / steps;
    await touch("touchMove", x, y);
    await page.evaluate(`window.__demo.tap(${x}, ${y})`);
    await wait(page, 40);
  }
  await page.evaluate(
    `window.__demo.spot(${JSON.stringify(b)}, ${JSON.stringify(caption)})`,
  );
  await wait(page, ms);
  await page.evaluate("window.__demo.clear()");
  await touch("touchEnd", end.x, end.y);
  await cdp.detach();
  await wait(page, 800);
}
