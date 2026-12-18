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
  // The top row's Answer is Home's one default Button (§3.4).
  const answer = row.getByRole("button", { name: "Answer" });
  await expect(answer).toHaveAttribute("data-variant", "default");
  await expect(page.locator('[data-slot="button"][data-variant="default"]')).toHaveCount(
    1,
  );
  await expect(page.getByText("Nothing needs you.")).toHaveCount(0);
  // Under Needs you, the Working tile, the next glance (ticket 839): none of the six running
  // Sessions is at work, the Waiting one included, and the tiles sit above the cards.
  const working = page.locator("[data-slot=stat-tile]").filter({ hasText: "Working" });
  await expect(working).toContainText("0 of 6");
  await expect(working).toContainText("Your turn on 6");
  const under = async (upper: typeof needs, lower: typeof needs) => {
    const a = await upper.boundingBox();
    const b = await lower.boundingBox();
    return (b?.y ?? 0) >= (a?.y ?? 0) + (a?.height ?? 0);
  };
  expect(await under(needs, working)).toBe(true);
  expect(await under(working, page.locator("[data-slot=workspace-card]").first())).toBe(
    true,
  );

  // On a phone it opens at the question, in the Chat view (ticket 178).
  await answer.click();
  await expect(page).toHaveURL(new RegExp(`/s/${session}\\?view=chat`));
  await expect(
    page.getByRole("heading", { name: "Share sheet", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Chat view" })).toBeVisible();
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
  // Nothing to answer, so Home has no default Button: New Workspace stays quiet (ticket 260).
  await expect(page.locator('[data-slot="button"][data-variant="default"]')).toHaveCount(
    0,
  );
});

test("an Exited Session shows on Home, and its row opens its page, where Carry on is", async ({
  page,
}) => {
  const world = worldOf(h);
  const alpha = await world.workspace("alpha");
  const exporting = await world.idea(alpha, "Export to CSV");
  await world.move(exporting, "Build", "Grill");
  await world.synced();
  const session = await world.sessionOf(exporting);
  await h.send(session, "/exit");
  await expect
    .poll(async () => (await h.state()).sessions.find((s) => s.id === session)?.state)
    .toBe("exited");
  await page.goto(h.base);
  const row = page
    .getByRole("list", { name: "Needs you" })
    .getByRole("listitem")
    .filter({ hasText: "Export to CSV" });
  await expect(row).toContainText("Exited");
  await expect(row).toContainText("Build stage · alpha");
  // Exited isn't rolled up: the card's line counts what a Session asks (design language 3.2).
  await expect(page.locator("[data-slot=workspace-card]")).not.toContainText("Exited");
  await row.getByRole("button", { name: "Open Session" }).click();
  await expect(page).toHaveURL(new RegExp(`/s/${session}`));
  await expect(page.getByRole("button", { name: "Carry on" })).toBeVisible();
});
