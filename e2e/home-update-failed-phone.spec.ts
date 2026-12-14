import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { computedColour } from "./colour.ts";

/**
 * Ticket 176, Storyboard 17 step 1: a failed Update shows on Home as a notice in the danger
 * colour, with See the Update, until the next good Update.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

function lastUpdate(record: object) {
  mkdirSync(join(h.root, "data"), { recursive: true });
  writeFileSync(join(h.root, "data", "last-update.json"), JSON.stringify(record));
}

test("a failed Update shows on Home in the danger colour, and See the Update opens the Version", async ({
  page,
}) => {
  lastUpdate({
    at: Date.now() - 20 * 60_000,
    outcome: "failed",
    from: "abc1234",
    to: "def5678",
    reason: "the new version did not build or pass its tests\nnpm ERR! exit 1",
    running: "abc1234",
  });
  await page.goto(h.base);
  const notice = page.getByRole("alert").filter({ hasText: "The last Update failed" });
  await expect(notice).toBeVisible();
  // Its reason's first line only; the rest is in Settings.
  await expect(notice).toContainText("the new version did not build or pass its tests");
  await expect(notice).not.toContainText("npm ERR!");
  // Danger, not attention: an Update is work that failed (design language 3.2).
  const danger = await computedColour(page, "var(--status-danger)");
  expect(await notice.evaluate((element) => getComputedStyle(element).color)).toBe(
    danger,
  );

  await notice.getByRole("button", { name: "See the Update" }).click();
  await expect(page).toHaveURL(/\/settings\?tab=k-factory$/);
  const version = page.getByRole("region", { name: "Version" });
  await expect(version.getByText(/^Update failed 20 min ago/)).toBeInViewport();
});

test("a good Update after a failed one leaves Home with no notice", async ({ page }) => {
  lastUpdate({
    at: Date.now() - 2 * 3_600_000,
    outcome: "failed",
    reason: "git fetch failed",
  });
  await page.goto(h.base);
  await expect(page.getByRole("alert")).toContainText("The last Update failed");

  lastUpdate({ at: Date.now(), outcome: "updated", from: "abc1234", to: "def5678" });
  await page.reload();
  await expect(page.getByRole("heading", { name: "k-factory" })).toBeVisible();
  await expect(page.getByText("The last Update failed")).toHaveCount(0);
});

test("with no Update yet, Home shows no Update notice", async ({ page }) => {
  await page.goto(h.base);
  await expect(page.getByRole("heading", { name: "k-factory" })).toBeVisible();
  await expect(page.getByText("The last Update failed")).toHaveCount(0);
});
