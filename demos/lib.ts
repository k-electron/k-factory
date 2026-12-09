/**
 * Helpers for feature demos: each demo drives the real app in Playwright (see
 * demos/playwright.config.ts) and calls out the feature with a ring, a caption and a tap mark
 * drawn by demos/overlay.js. The overlay never takes a tap, so every step is a real one.
 * It is called through string expressions because this tsconfig has no DOM types.
 */
import { resolve } from "node:path";
import type { Locator, Page } from "@playwright/test";

const OVERLAY = resolve("demos/overlay.js");

/** How long a viewer gets to read a caption. */
const READ_MS = 2600;

const wait = (page: Page, ms: number) => page.waitForTimeout(ms);

export async function installOverlay(page: Page) {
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
