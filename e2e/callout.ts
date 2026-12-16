import { expect, type Locator, type Page } from "@playwright/test";

/**
 * A Callout (design language §3.10, ticket 205): why one action failed, pinned to the control it
 * is about, floating over the page.
 */
export function callout(page: Page, text: string): Locator {
  return page.locator("[data-callout]").filter({ hasText: text });
}

/** Where the Callout sits against its control: below it, above it, or apart from it. */
export async function placeAgainst(
  shown: Locator,
  control: Locator,
): Promise<"below" | "above" | "apart"> {
  const box = await shown.boundingBox();
  const at = await control.boundingBox();
  if (!box || !at) return "apart";
  const overlapsAcross = box.x < at.x + at.width && at.x < box.x + box.width;
  if (!overlapsAcross) return "apart";
  // The pointer and the gap between them come to a few pixels; 20 allows for the rise.
  if (Math.abs(box.y - (at.y + at.height)) <= 20) return "below";
  if (Math.abs(at.y - (box.y + box.height)) <= 20) return "above";
  return "apart";
}

/**
 * Checks that a failure shows as a Callout at `control`, saying `text` as an alert, with its ×,
 * and that it didn't take focus from where the Owner was.
 */
export async function expectCalloutAt(page: Page, control: Locator, text: string) {
  // An earlier Callout with the same words can still be open at another control, so this takes
  // the one placed against `control`.
  let at = -1;
  await expect
    .poll(async () => {
      const each = await callout(page, text).all();
      for (const [index, one] of each.entries())
        if ((await one.isVisible()) && (await placeAgainst(one, control)) !== "apart")
          at = index;
      return at;
    })
    .toBeGreaterThanOrEqual(0)
    .catch(async (error: Error) => {
      // Say what was there instead, so a miss tells a lost pick from a misplaced Callout
      // (issue 512).
      const field = await control.boundingBox().catch(() => null);
      const seen = [];
      for (const one of await page.locator("[data-callout]").all())
        seen.push({
          text: (
            await one
              .textContent()
              .then((words) => words ?? "")
              .catch(() => "")
          ).slice(0, 80),
          visible: await one.isVisible(),
          box: await one.boundingBox().catch(() => null),
        });
      throw new Error(
        `${error.message}\nNo Callout saying "${text}" at the control ${JSON.stringify(field)}; Callouts on the page: ${JSON.stringify(seen)}`,
      );
    });
  const shown = callout(page, text).nth(at);
  await expect(shown.getByRole("alert")).toContainText(text);
  await expect(shown.getByRole("button", { name: "Dismiss" })).toBeVisible();
  expect(await shown.evaluate((node) => node.contains(document.activeElement))).toBe(
    false,
  );
  return shown;
}
