import type { Page } from "@playwright/test";

/**
 * Waits until the open sheet's entrance has run: it has slid up and its sections have risen in,
 * so a tap lands where a control rests (issue 425). A busy runner can draw a frame late, and
 * Playwright then reads a control as still while the sheet is about to slide on under it. Loops,
 * such as a running Session's ripple, never end, so they aren't waited for.
 */
export async function untilSheetRests(page: Page): Promise<void> {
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
