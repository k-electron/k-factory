import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { alphaAndBeta, worldOf } from "./storyboard-world.ts";

/**
 * Ticket 471 (#177, Storyboards 1 and 3): Home opens on what needs the Owner across every
 * Workspace, one row per Session, the top one's Answer Home's one default Button; with nothing
 * needing the Owner, one calm line says so.
 */
let h: Harness;

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("a Waiting Session in one Workspace shows on Home, and its row's Answer opens that Session", async ({
  page,
}) => {
  const session = await alphaAndBeta(h);
  await page.goto(h.base);
  const needs = page.getByRole("list", { name: "Needs you" });
  const row = needs.getByRole("listitem").filter({ hasText: "Share sheet" });
  await expect(row).toBeVisible();
  await expect(row).toContainText("Grill stage · alpha");
  await expect(row.getByText("Waiting for you")).toBeAttached();
  // The top row's Answer is Home's one default Button; `+ Workspace` steps back (§3.4).
  const answer = row.getByRole("button", { name: "Answer" });
  await expect(answer).toHaveAttribute("data-variant", "default");
  await expect(page.getByRole("button", { name: "Workspace" })).toHaveAttribute(
    "data-variant",
    "outline",
  );
  await expect(page.locator('[data-slot="button"][data-variant="default"]')).toHaveCount(
    1,
  );
  await expect(page.getByText("Nothing needs you.")).toHaveCount(0);

  await answer.click();
  await expect(page).toHaveURL(new RegExp(`/s/${session}\\?view=terminal`));
  await expect(
    page.getByRole("heading", { name: "Share sheet", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("group", { name: "Extra keys" })).toBeVisible();
});

test("with nothing waiting, Home says nothing needs you", async ({ page }) => {
  const world = worldOf(h);
  const alpha = await world.workspace("alpha");
  await world.move(await world.idea(alpha, "Dark mode"), "Spec", "Grill");
  await world.synced();
  await page.goto(h.base);
  await expect(page.locator("[data-slot=workspace-card]")).toHaveCount(1);
  await expect(page.getByText("Nothing needs you.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Needs you" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Workspace" })).toHaveAttribute(
    "data-variant",
    "default",
  );
});
