import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/** #8: Settings shows the commit the Host runs and how its last update went. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("Settings shows the running commit and the last update", async ({ page }) => {
  await page.goto(`${h.base}/settings?tab=k-factory`);
  const card = page.getByRole("region", { name: "Version" });
  await expect(card.getByText(/^[0-9a-f]{7} · /)).toBeVisible();
  await expect(card.getByText("No update has run on this Host yet")).toBeVisible();

  mkdirSync(join(h.root, "data"), { recursive: true });
  writeFileSync(
    join(h.root, "data", "last-update.json"),
    JSON.stringify({
      at: Date.now() - 2 * 3_600_000,
      outcome: "failed",
      from: "abc1234",
      to: "def5678",
      reason: "the new version did not build or pass its tests",
      running: "abc1234",
    }),
  );
  await page.reload();
  await expect(
    card.getByText(
      "Update failed 2 h ago: the new version did not build or pass its tests. Still running abc1234",
    ),
  ).toBeVisible();
});

test("Settings says when the version can't be read", async ({ page }) => {
  await page.route("**/api/version", (route) =>
    route.fulfill({ status: 500, body: "{}" }),
  );
  await page.goto(`${h.base}/settings?tab=k-factory`);
  const card = page.getByRole("region", { name: "Version" });
  // A failed read is failing work, announced as an alert (ticket 474, design language 3.2).
  await expect(card.getByRole("alert")).toContainText("Can't read the version");
});
