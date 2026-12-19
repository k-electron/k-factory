import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { alphaAndBeta, worldOf } from "./storyboard-world.ts";

/**
 * Ticket 471 (#177, Storyboards 1 and 3): Home opens on what needs the Owner across every
 * Workspace, one row per Session, the top one's Answer Home's one default Button; with nothing
 * needing the Owner, one calm line says so. Ticket 840: a row's problem with one fix, a Session
 * that ended by itself, opens from its state in a Popover holding Carry on.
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
  // A Waiting row has nothing to fix in place: its Answer is its one control.
  await expect(row.getByRole("button")).toHaveCount(1);
  // The top row's Answer is Home's one default Button (§3.4).
  const answer = row.getByRole("button", { name: "Answer" });
  await expect(answer).toHaveAttribute("data-variant", "default");
  await expect(page.locator('[data-slot="button"][data-variant="default"]')).toHaveCount(
    1,
  );
  await expect(page.getByText("Nothing needs you.")).toHaveCount(0);
  // Under Needs you, the Working tile, the next glance (ticket 839): none of the six running
  // Sessions is at work, the Waiting one included, and the tiles sit above the cards.
  const working = page.locator("[data-tile]").filter({ hasText: "Working" });
  await expect(working).toContainText("0 of 6");
  await expect(working).toContainText("Your turn on 6");
  // Its status word, the state it counts, and only the line's count in ink (ticket 851).
  await expect(working.locator("[data-slot=tile-status]")).toHaveText("Your turn");
  await expect(working.locator("[data-slot=tile-line] [data-ink]")).toHaveText("6");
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

test("an Exited Session's row says why and carries it on in place, Open Session at its end", async ({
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
  await expect(row).toContainText("Build stage · alpha");
  // Exited isn't rolled up: the card's line counts what a Session asks (design language 3.2).
  await expect(page.locator("[data-slot=workspace-card]")).not.toContainText("Exited");
  // The row's one action stays at its end (design language 2.4).
  await expect(row.getByRole("button", { name: "Open Session" })).toBeVisible();

  // Its state is the trigger of a Popover with why it ended and its one fix (2.1, ticket 840).
  await row.getByRole("button", { name: "Exited" }).click();
  const why = page.getByRole("dialog");
  await expect(why).toContainText("exit code");
  await expect(why.getByRole("button")).toHaveCount(1);
  await why.getByRole("button", { name: "Carry on" }).click();

  // Carry on lands on the new Session with its Prompt typed, as everywhere (ADR 0068).
  await expect(page).toHaveURL(/\/s\//);
  await expect(page).not.toHaveURL(new RegExp(session));
  await expect(page.locator(".xterm-rows")).toContainText("Carry on where you stopped.");
  await page.goto(h.base);
  await expect(page.locator("[data-slot=workspace-card]")).toHaveCount(1);
  await expect(
    page.getByRole("listitem").filter({ hasText: "Export to CSV" }),
  ).toHaveCount(0);
});
