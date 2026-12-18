import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * Issue 824: the sheet's tallest height was 92% of the screen, a fraction of a pixel on most
 * phones (771.875 px on a Pixel 7), so a full sheet rested a fraction of a pixel below a whole
 * one. Its text, drawn on the sheet's own layer, then landed a pixel up or down depending on
 * when the phone drew it: a busy phone drew the docs' pictures a pixel off (tickets 664, 824).
 * The tallest sheet is now a whole number of pixels, so a full sheet rests on a whole pixel.
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("a sheet at its tallest rests on a whole pixel (issue 824)", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Search" });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const sheet = page.locator('[data-slot="drawer-popup"]');
  await expect(sheet).toHaveAttribute("data-rested", "");
  const tallest = await sheet.evaluate((each) => getComputedStyle(each).maxHeight);
  expect(Number.parseFloat(tallest) % 1).toBe(0);
  const top = await sheet.evaluate((each) => each.getBoundingClientRect().top);
  expect(top % 1).toBe(0);
});
