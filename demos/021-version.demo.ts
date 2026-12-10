import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import type { UpdateRecord } from "../src/shared/api.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #8: Settings shows the commit the Host runs and how its last update went. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/** Leaves `record` where the hourly update would, then shows the card again. */
async function afterAnUpdate(page: Page, record: UpdateRecord) {
  mkdirSync(join(h.root, "data"), { recursive: true });
  writeFileSync(join(h.root, "data", "last-update.json"), JSON.stringify(record));
  await page.reload();
}

test("Settings shows the version and the last update", async ({ page }) => {
  const hour = 3_600_000;
  await page.goto(`${h.base}/settings`);
  const card = page.getByRole("region", { name: "Version" });

  await chapter(page, "In Settings", "Which version is this Host running?");
  await expect(card.getByText(/^[0-9a-f]{7} · /)).toBeVisible();
  await spotlight(card, "The commit it runs, and no update yet");

  await chapter(page, "After an hourly update", "It moved to the newest main");
  await afterAnUpdate(page, {
    at: Date.now() - 12 * 60_000,
    outcome: "updated",
    from: "abc1234",
    to: "def5678",
  });
  await expect(card.getByText(/^Updated from abc1234 to def5678/)).toBeVisible();
  await spotlight(card, "From which commit to which, and when");

  await chapter(page, "When an update fails", "It says why, and what still runs");
  await afterAnUpdate(page, {
    at: Date.now() - 2 * hour,
    outcome: "failed",
    from: "def5678",
    to: "0a1b2c3",
    reason: "the new version did not build or pass its tests",
    running: "def5678",
  });
  await expect(card.getByText(/^Update failed 2 h ago/)).toBeVisible();
  await spotlight(card, "A bad main never replaces a working install");
});
