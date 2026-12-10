/** PROTOTYPE (#76, throwaway): drags for the drawn-graph demos, by touch (press-and-hold) or mouse. */
import type { Locator, Page } from "@playwright/test";

async function centre(target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error(`${target} is not on screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Press and hold `card`, then drag it onto `target` and let go, marking the finger. */
export async function touchDrag(page: Page, card: Locator, target: Locator) {
  const a = await centre(card);
  const b = await centre(target);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  await page.evaluate(`window.__demo.tap(${a.x}, ${a.y})`);
  await touch("touchStart", a.x, a.y);
  await page.waitForTimeout(600); // the hold
  const steps = 30;
  for (let i = 1; i <= steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps;
    const y = a.y + ((b.y - a.y) * i) / steps;
    await touch("touchMove", x, y);
    await page.waitForTimeout(35);
  }
  await page.waitForTimeout(900); // hover over the target, so the hint can be read
  await touch("touchEnd", b.x, b.y);
  await page.evaluate(`window.__demo.tap(${b.x}, ${b.y})`);
  await page.waitForTimeout(900);
}

/** Drags `card` onto `target` with the mouse. */
export async function mouseDrag(page: Page, card: Locator, target: Locator) {
  const a = await centre(card);
  const b = await centre(target);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  const steps = 30;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(
      a.x + ((b.x - a.x) * i) / steps,
      a.y + ((b.y - a.y) * i) / steps,
    );
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(900);
  await page.mouse.up();
  await page.waitForTimeout(900);
}
