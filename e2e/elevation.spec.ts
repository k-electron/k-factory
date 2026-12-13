import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import {
  longestBlockDuring,
  outsideTheRule,
  recorded,
  recordMotion,
  shiftDuring,
} from "./motion.ts";

/**
 * Ticket 283 (design language 1.5, 1.6 rule 1), on a wide screen with a mouse: a card that lifts
 * from resting to raised fades in a shadow layer drawn at the next level while it moves 1 px by
 * transform; its own shadow never animates. Under reduced motion the lift is a colour change.
 */
let h: Harness;

test.beforeEach(async ({ context, isMobile }) => {
  test.skip(isMobile, "a mouse on a wide screen");
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h?.close();
});

/** The lifting card in the Design page's dark column, where the face changes too. */
async function liftingCard(page: Page): Promise<Locator> {
  await page.goto(`${h.base}/settings/design`);
  const card = page
    .getByRole("group", { name: "Elevation and shades" })
    .getByRole("group", { name: "Dark", exact: true })
    .locator(".elevation-lift");
  await card.scrollIntoViewIfNeeded();
  // Away from the card, and past the page's first draw.
  await page.mouse.move(0, 0);
  await page.waitForTimeout(600);
  return card;
}

const lifted = (card: Locator) =>
  card.evaluate((el) => ({
    translate: getComputedStyle(el).translate,
    layer: getComputedStyle(el, "::before").opacity,
    layerShadow: getComputedStyle(el, "::before").boxShadow,
    shadow: getComputedStyle(el).boxShadow,
    face: getComputedStyle(el).backgroundColor,
  }));

test("a card lifts by transform and fades a raised shadow in, moving nothing", async ({
  page,
}) => {
  const card = await liftingCard(page);
  const before = await lifted(card);
  expect(before.layer).toBe("0");
  expect(before.layerShadow).not.toBe("none");
  const since = (await recorded(page)).length;
  let shift = 0;
  const blocked = await longestBlockDuring(page, async () => {
    shift = await shiftDuring(page, () => card.hover());
  });
  const after = await lifted(card);
  expect(after.translate).toBe("0px -1px");
  expect(after.layer).toBe("1");
  // Its own shadow stays as it was: only the layer's opacity changes.
  expect(after.shadow).toBe(before.shadow);
  // In dark the raised face is a step lighter.
  expect(after.face).not.toBe(before.face);
  expect(shift).toBeLessThan(0.001);
  expect(blocked).toBeLessThan(100);
  const moved = (await recorded(page)).slice(since);
  expect(moved.flatMap((each) => each.properties)).toEqual(
    expect.arrayContaining(["opacity", "translate"]),
  );
  expect(outsideTheRule(moved)).toEqual([]);
});

test("under reduced motion the lift is a colour change at hover, and nothing is 0 ms", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const card = await liftingCard(page);
  const before = await lifted(card);
  const since = (await recorded(page)).length;
  await card.hover();
  await page.waitForTimeout(400);
  const after = await lifted(card);
  expect(after.translate).toBe("none");
  expect(after.face).not.toBe(before.face);
  const moved = (await recorded(page)).slice(since);
  expect(moved.flatMap((each) => each.properties)).toContain("background-color");
  expect(moved.flatMap((each) => each.properties)).not.toContain("translate");
  expect(moved.filter((each) => each.durationMs === 0)).toEqual([]);
  expect(outsideTheRule(moved)).toEqual([]);
});
