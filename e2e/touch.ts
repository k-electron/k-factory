/** Where a chip is held and let go on the board, and a finger that carries it there (#96). */
import { expect, type Locator, type Page } from "@playwright/test";

export async function centre(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("not on screen");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** The words over the chip in the air: what a drop where it is would do. */
export const airWords = (page: Page) =>
  page.locator("div:has(> [data-dragged-chip]) > p");

/**
 * A finger pressed on `from` for `holdMs`, then moved to `to` and lifted: once the chip in the air
 * `says` what the drop does, when it was held long enough to pick the chip up.
 */
export async function touchDrag(
  page: Page,
  from: Locator,
  to: Locator,
  holdMs: number,
  says?: string,
) {
  const cdp = await page.context().newCDPSession(page);
  const a = await centre(from);
  const b = await centre(to);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  await touch("touchStart", a.x, a.y);
  await page.waitForTimeout(holdMs);
  for (let step = 1; step <= 12; step++) {
    await touch(
      "touchMove",
      a.x + ((b.x - a.x) * step) / 12,
      a.y + ((b.y - a.y) * step) / 12,
    );
  }
  if (says) await expect(airWords(page)).toHaveText(says);
  await touch("touchEnd", b.x, b.y);
}
