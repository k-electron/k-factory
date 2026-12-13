import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * Ticket 500 (#258): on a wide screen, where the lines run side by side, the empty Flows fold
 * under one row after the lines with work, and each Device remembers it open or folded.
 */
let h: Harness;

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ context, isMobile }) => {
  test.skip(isMobile, "a phone shows one line at a time, under its tab");
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h?.close();
});

test("the empty Flows fold under one row, and the fold survives a reload", async ({
  page,
}) => {
  const world = worldOf(h);
  const workspace = await world.workspace("alpha");
  await world.move(await world.idea(workspace, "Share sheet"), "Grill", "Grill");
  await world.move(
    await world.idea(workspace, "Search everything"),
    "Chart",
    "Wayfinder",
  );
  await world.synced();
  await page.goto(`${h.base}/w/${workspace}`);

  await expect(page.getByRole("region", { name: "Grill line" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Wayfinder line" })).toBeVisible();
  const fold = page.getByRole("button", { name: /^Empty Flows/ });
  await expect(fold).toHaveText(/Empty Flows\s*6/);
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("region", { name: "Diagnose line" })).toBeHidden();
  // The lines with work come first, the fold after them.
  const order = await page
    .locator('[aria-label$=" line"], [data-slot="collapsible-trigger"]')
    .evaluateAll((each) =>
      each.map((node) => node.getAttribute("aria-label") ?? node.textContent ?? ""),
    );
  expect(order.slice(0, 3)).toEqual(["Grill line", "Wayfinder line", "Empty Flows6"]);

  await fold.click();
  await expect(fold).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("region", { name: "Diagnose line" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Empty Flows/ })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(page.getByRole("region", { name: "Diagnose line" })).toBeVisible();
});
