import type { Locator } from "@playwright/test";

/**
 * How many lines an element's text is laid out on: the distinct tops of its text's line boxes.
 * A note that must keep to one line (ticket 639) reads 1 however wide the phone is.
 */
export function lines(element: Locator): Promise<number> {
  return element.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
  });
}

/** The narrowest phone k-factory is laid out for: 360 px wide, as many Android phones are. */
export const NARROW_PHONE = { width: 360, height: 780 };
