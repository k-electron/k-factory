import { expect, type Page } from "@playwright/test";

/**
 * Waits until the open sheet's entrance has run: it has slid up and its sections have risen in,
 * so a tap lands where a control rests (#425). A busy runner can draw a frame late, and
 * Playwright then reads a control as still while the sheet is about to slide on under it. Loops,
 * such as a running Session's ripple, never end, so they aren't waited for. A sheet that arrives
 * with its page, as by Up from a Session, shows its header alone while the page crosses over and
 * draws its sections once it has (ticket 600), so their rise is waited for too.
 */
export async function untilSheetRests(page: Page): Promise<void> {
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").locator("[data-framed]")).toHaveCount(0);
  await page.getByRole("dialog").evaluate((sheet) =>
    Promise.all(
      sheet
        .getAnimations({ subtree: true })
        .filter(
          (each) =>
            each.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY,
        )
        // A rise that a re-render takes off ends early, as cancelled: the sheet rests all the same.
        .map((each) => each.finished.catch(() => undefined)),
    ),
  );
}
