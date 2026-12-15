import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { type Motion, recorded, recordMotion, shiftDuring } from "./motion.ts";
import { untilSheetRests } from "./sheet.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * Ticket 365 (Storyboards 6 and 7, step 4): a Move or a Start made from an Idea's sheet lands in
 * the Session it opens. Back on the board, the chip glides once from the Stop it left to the one
 * it is at, as the board comes into view, so the Owner sees the Idea went where they meant. A
 * reload, or a first visit, draws it in place. Under reduced motion it fades in where it lands.
 */
let h: Harness;

test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ context }) => {
  await recordMotion(context);
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const TITLE = "Keyboard shortcuts";
const stop = (page: Page, name: string) =>
  page.getByRole("tabpanel").getByRole("region", { name, exact: true });
const chipIn = (place: Locator) =>
  place.getByRole("button", { name: TITLE, exact: true });
/** The chip's own animations, since `since` were recorded. */
const chipMotion = async (page: Page, since: number): Promise<Motion[]> =>
  (await recorded(page))
    .slice(since)
    .filter((each) => each.on === TITLE && each.kind !== "transition");
const travels = (each: Motion) =>
  each.kind === "script" && each.properties.includes("transform") && each.from !== "none";

/** The board of alpha, with the Idea at `stage` on Grill, or queued with none. */
async function boardWith(page: Page, stage?: string): Promise<string> {
  const world = worldOf(h);
  const alpha = await world.workspace("alpha");
  const idea = await world.idea(alpha, TITLE);
  if (stage) {
    await world.move(idea, stage, "Grill");
    await world.sessionOf(idea);
  }
  await page.goto(`${h.base}/w/${alpha}`);
  await expect(page.getByRole("button", { name: TITLE, exact: true })).toBeVisible();
  await page.waitForTimeout(900);
  return idea;
}

/** Up from the Session to the Idea's sheet, then closes it: the board comes into view. */
async function upAndClose(page: Page) {
  await page.getByRole("button", { name: "Up", exact: true }).click();
  await untilSheetRests(page);
  await page.getByRole("button", { name: "Close", exact: true }).click();
}

test("a Route taken from the sheet: back on the board, the chip glides from Review to Retro, once", async ({
  page,
}) => {
  await boardWith(page, "Review");
  await chipIn(stop(page, "Review")).click();
  await untilSheetRests(page);
  await page.getByRole("button", { name: "Merged → Retro" }).click();
  await expect(page).toHaveURL(/\/s\//);
  await page.waitForTimeout(600);

  const since = (await recorded(page)).length;
  const shift = await shiftDuring(page, async () => {
    await upAndClose(page);
    await expect(chipIn(stop(page, "Retro"))).toBeVisible();
  });
  expect(shift).toBeLessThan(0.001);
  expect((await chipMotion(page, since)).filter(travels)).toHaveLength(1);

  // Once: a reload draws it where it is, with no glide.
  await page.reload();
  await expect(chipIn(stop(page, "Retro"))).toBeVisible();
  await page.waitForTimeout(900);
  expect((await chipMotion(page, 0)).filter(travels)).toEqual([]);
});

test("an Idea started from the queue: back on the board, its chip glides from the queue onto Grill", async ({
  page,
}) => {
  await boardWith(page);
  const queue = page.getByRole("region", { name: "Idea queue", exact: true });
  await chipIn(queue).click();
  await untilSheetRests(page);
  await page.getByRole("button", { name: "Start Grill" }).click();
  await expect(page).toHaveURL(/\/s\//);
  await page.waitForTimeout(600);

  const since = (await recorded(page)).length;
  const shift = await shiftDuring(page, async () => {
    await upAndClose(page);
    await expect(chipIn(stop(page, "Grill"))).toBeVisible();
  });
  expect(shift).toBeLessThan(0.001);
  const moves = (await chipMotion(page, since)).filter(travels);
  expect(moves).toHaveLength(1);
});

test("with reduced motion the chip fades in where it lands, and doesn't travel", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await boardWith(page, "Review");
  await chipIn(stop(page, "Review")).click();
  await untilSheetRests(page);
  await page.getByRole("button", { name: "Merged → Retro" }).click();
  await expect(page).toHaveURL(/\/s\//);
  await page.waitForTimeout(600);

  const since = (await recorded(page)).length;
  await upAndClose(page);
  await expect(chipIn(stop(page, "Retro"))).toBeVisible();
  await page.waitForTimeout(900);
  const motion = await chipMotion(page, since);
  expect(motion.filter(travels)).toEqual([]);
  expect(motion.some((each) => each.properties.includes("opacity"))).toBe(true);
});
