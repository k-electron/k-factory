import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { recorded, recordMotion, shiftDuring } from "./motion.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * #350 (Storyboard 1, step 1): each Workspace card on Home says what moved since this Device
 * last showed it, and the moved Idea's dot glides from its old Stop on Home's first draw.
 */
let h: Harness;

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

const card = (page: Page) => page.locator("[data-slot=workspace-card]").first();
const SINCE = "Since you last looked";

/**
 * alpha with "Dark mode" at Grill, shown on Home once; then the Owner goes to Settings and,
 * while away, "Dark mode" Moves on to Spec; the Owner comes Back to Home.
 */
async function moveWhileAway(page: Page) {
  const world = worldOf(h);
  const alpha = await world.workspace("alpha");
  const darkMode = await world.idea(alpha, "Dark mode");
  await world.move(darkMode, "Grill", "Grill");
  await world.synced();
  await page.goto(h.base);
  await expect(card(page)).toContainText("on the Pipeline");
  await expect(card(page)).not.toContainText(SINCE);
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/settings/);
  await world.move(darkMode, "Spec", "Grill");
  await world.synced();
  return { alpha, darkMode };
}

/** The dots' translate transitions recorded since the page loaded. */
const dotGlides = async (page: Page) =>
  (await recorded(page)).filter(
    (each) =>
      each.on === "pipeline-dot" &&
      each.kind === "transition" &&
      each.properties.includes("translate"),
  );

test("a Move made after the Owner left shows on Home's card, and goes once the board was looked at", async ({
  page,
}) => {
  await moveWhileAway(page);
  const shift = await shiftDuring(page, async () => {
    await page.goBack();
    await expect(card(page)).toContainText(`${SINCE}: 1 Move`);
  });
  // The line is there from the card's first draw: nothing shifts as it shows (§1.6 rule 3).
  expect(shift).toBeLessThan(0.001);

  await card(page).getByRole("button", { name: "alpha" }).click();
  await expect(page).toHaveURL(/\/w\//);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(card(page)).toContainText("on the Pipeline");
  await expect(card(page)).not.toContainText(SINCE);
});

test("the moved Idea's dot glides on Home's first draw, and not on a refresh from the Host", async ({
  page,
}) => {
  await moveWhileAway(page);
  const before = (await dotGlides(page)).length;
  await page.goBack();
  await expect(card(page)).toContainText(`${SINCE}: 1 Move`);
  await expect.poll(async () => (await dotGlides(page)).length).toBeGreaterThan(before);
  await expect(card(page).locator("[data-slot=pipeline-dot]")).toHaveAttribute(
    "data-dot-stop",
    "Spec",
  );

  // Home has now shown the Move, so a reload draws the dot where it is, with no glide.
  await page.reload();
  await expect(card(page)).toContainText("on the Pipeline");
  await expect(card(page)).not.toContainText(SINCE);
  await page.waitForTimeout(600);
  expect(await dotGlides(page)).toEqual([]);
});

test("under reduced motion the moved Idea's dot fades in where it is", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await moveWhileAway(page);
  await page.goBack();
  await expect(card(page)).toContainText(`${SINCE}: 1 Move`);
  const dot = card(page).locator("[data-slot=pipeline-dot]");
  await expect(dot).toHaveAttribute("data-dot-stop", "Spec");
  await expect(dot).toHaveClass(/decor-appear/);
  await page.waitForTimeout(600);
  expect(await dotGlides(page)).toEqual([]);
});

test("a first visit on a Device says nothing moved", async ({ page }) => {
  const world = worldOf(h);
  const alpha = await world.workspace("alpha");
  const darkMode = await world.idea(alpha, "Dark mode");
  await world.move(darkMode, "Grill", "Grill");
  await world.move(darkMode, "Spec", "Grill");
  await world.synced();
  await page.goto(h.base);
  await expect(card(page)).toContainText("on the Pipeline");
  await expect(card(page)).not.toContainText(SINCE);
});
