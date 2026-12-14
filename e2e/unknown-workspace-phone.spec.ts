import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * Ticket 184 (design language 4, no dead ends): an address that names no Workspace this Host has,
 * opened as it is, as from an old link, says so, with a way Home. A Workspace deleted on this page
 * still lands Home in its place (ticket 436).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("an unknown Workspace's address says so and offers Home", async ({ page }) => {
  await page.goto(`${h.base}/w/no-such-workspace`);
  await expect(page.getByText("There's no Workspace at this address")).toBeVisible();
  await expect(page).toHaveURL(/\/w\/no-such-workspace$/);

  await page.getByRole("button", { name: "Go Home" }).click();
  await expect(page).toHaveURL(`${h.base}/`);
  await expect(page.getByRole("button", { name: "New Workspace" })).toBeVisible();
});
