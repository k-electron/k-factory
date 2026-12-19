import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * Ticket 855: on a wide screen the Sheet comes in from the right with a short travel, about 40 px,
 * fading in at `open`, and leaves the same way at `close`, rather than sliding its whole width.
 * Under reduced motion it only fades. The phone's Drawer is unchanged (motion-phone.spec.ts).
 */
let h: Harness;

test.beforeEach(async ({ context }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "the phone's sheet is a Drawer");
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h?.close();
});

/** The Design page's Sheet, opened. */
async function openSheet(page: Page): Promise<Locator> {
  await page.goto(`${h.base}/settings/design`);
  await page.getByRole("button", { name: "Open a Sheet" }).click();
  const sheet = page.locator('[data-slot="sheet-content"]');
  await expect(sheet).toBeAttached();
  return sheet;
}

/**
 * Where `sheet`'s running animation draws it at its start and at its end: how far it travels
 * from its edge, and its opacity at the start.
 */
const travel = (sheet: Locator) =>
  sheet.evaluate((el) => {
    const [animation] = el.getAnimations();
    if (!animation) return undefined;
    animation.pause();
    animation.currentTime = 0;
    const from = el.getBoundingClientRect().left;
    const opacity = Number(getComputedStyle(el).opacity);
    animation.finish();
    return { by: Math.round(from - el.getBoundingClientRect().left), opacity };
  });

test("the wide screen's Sheet fades in from 40 px off its edge, and leaves the same way", async ({
  page,
}) => {
  const sheet = await openSheet(page);
  expect(await travel(sheet)).toEqual({ by: 40, opacity: 0 });
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveAttribute("data-state", "closed");
  const leaving = await sheet.evaluate((el) => {
    const [animation] = el.getAnimations();
    if (!animation) return undefined;
    animation.pause();
    animation.currentTime = 0;
    const at = el.getBoundingClientRect().left;
    // A millisecond before its end, past which the sheet is drawn at rest again.
    animation.currentTime = Number(animation.effect?.getComputedTiming().duration) - 1;
    return {
      by: el.getBoundingClientRect().left - at,
      opacity: Number(getComputedStyle(el).opacity),
    };
  });
  expect(leaving?.by).toBeCloseTo(40, -0.5);
  expect(leaving?.opacity).toBeLessThan(0.05);
});

test("with reduced motion the wide screen's Sheet only fades", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sheet = await openSheet(page);
  expect(await travel(sheet)).toEqual({ by: 0, opacity: 0 });
});
