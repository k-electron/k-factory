import { expect, type Page } from "@playwright/test";

/**
 * Shows the Flow named `name` on a phone's board (ticket 499): its tab where it has one (a Flow
 * with work, or the one shown), else its row under More.
 */
export async function showFlow(page: Page, name: string): Promise<void> {
  const tabs = page.getByRole("tablist", { name: "Flows" });
  await expect(tabs.getByRole("tab").first()).toBeVisible();
  const tab = tabs.getByRole("tab", { name: new RegExp(`^${name}`) });
  if ((await tab.count()) > 0) await tab.click();
  else {
    await page.getByRole("button", { name: "More Flows" }).click();
    await page.getByRole("menuitem", { name: new RegExp(`^${name}`) }).click();
  }
  await expect(tabs.getByRole("tab", { name: new RegExp(`^${name}`) })).toHaveAttribute(
    "aria-selected",
    "true",
  );
}
