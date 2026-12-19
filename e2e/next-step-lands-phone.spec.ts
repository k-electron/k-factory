import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";
import { alphaAndBeta } from "./storyboard-world.ts";

/**
 * Ticket 852: a line that points to the next thing to do lands on its row. Home's Sessions tile
 * says whose turn it is ("Your turn on 1"); a tap scrolls that Session's row, its Needs you row
 * or else its Workspace's card, clear of the TopBar, and the row shows a short highlight there,
 * faded in place under reduced motion.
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

const sessionsTile = (page: Page) =>
  page.locator("[data-tile]").filter({ hasText: "Sessions" });

/** The highlights playing on the page: each one's name, pseudo-element and what it moves. */
const highlights = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((each) => (each as CSSAnimation).animationName === "land")
      .map((each) => {
        const effect = each.effect as KeyframeEffect;
        return {
          pseudo: effect.pseudoElement,
          moves: [
            ...new Set(
              effect
                .getKeyframes()
                .flatMap((frame) => Object.keys(frame))
                .filter(
                  (key) =>
                    !["offset", "computedOffset", "easing", "composite"].includes(key),
                ),
            ),
          ],
          ms: Number(effect.getComputedTiming().duration),
        };
      }),
  );

/** Whether `row` shows whole, under the TopBar and above the screen's foot. */
async function inView(page: Page, row: Locator): Promise<boolean> {
  const box = await row.boundingBox();
  const bar = await page.getByRole("banner").boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  if (!box || !bar) return false;
  return box.y >= bar.y + bar.height && box.y + box.height <= height;
}

test("Sessions' line lands on the Needs you row of the Session whose turn it is", async ({
  page,
}) => {
  await alphaAndBeta(h);
  await page.goto(h.base);
  const row = page
    .getByRole("list", { name: "Needs you" })
    .getByRole("listitem")
    .filter({ hasText: "Share sheet" });
  await expect(row).toBeVisible();
  await expect(page.locator(".decor-rise")).toHaveCount(0);

  await sessionsTile(page).getByRole("button", { name: "Your turn on 6" }).click();
  await expect(row).toHaveClass(/\bland\b/);
  expect(await highlights(page)).toEqual([
    expect.objectContaining({ pseudo: "::before", moves: ["opacity"] }),
  ]);
  // Its Answer takes the focus, so the keyboard and a screen reader carry on from the row.
  await expect(row.getByRole("button", { name: "Answer" })).toBeFocused();
  // Landing is no page: the address stays Home's.
  await expect(page).toHaveURL(`${h.base}/`);
});

test("with no Needs you row, it lands on the Workspace's card, clear of the TopBar, and at once under reduced motion", async ({
  page,
}) => {
  await openGrillSession(h, page);
  await page.goto(h.base);
  await expect(page.getByText("Nothing needs you.")).toBeVisible();
  await expect(page.locator(".decor-rise")).toHaveCount(0);
  // A screen cut through the card's middle, so it starts under the foot (an iPhone and a Pixel
  // differ in width, so in where the card falls).
  const card = page.locator("[data-slot=workspace-card] [data-slot=card]");
  const start = await card.boundingBox();
  await page.setViewportSize({
    width: page.viewportSize()?.width ?? 390,
    height: Math.floor((start?.y ?? 0) + (start?.height ?? 0) / 2),
  });
  expect(await inView(page, card)).toBe(false);

  await sessionsTile(page).getByRole("button", { name: "Your turn on 1" }).click();
  await expect(card).toHaveClass(/\bland\b/);
  await expect.poll(() => inView(page, card)).toBe(true);
  // It stops at the card's scroll margin, not flush under the TopBar.
  const bar = await page.getByRole("banner").boundingBox();
  const box = await card.boundingBox();
  expect((box?.y ?? 0) - ((bar?.y ?? 0) + (bar?.height ?? 0))).toBeGreaterThanOrEqual(8);

  // Under reduced motion the scroll is at once and the highlight only fades, in place.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("main").evaluate((main) => main.scrollTo({ top: 0 }));
  expect(await inView(page, card)).toBe(false);
  await sessionsTile(page).getByRole("button", { name: "Your turn on 1" }).click();
  expect(await inView(page, card)).toBe(true);
  const fades = await highlights(page);
  expect(fades).toEqual([
    expect.objectContaining({ pseudo: "::before", moves: ["opacity"] }),
  ]);
  expect(fades[0]?.ms).toBeGreaterThan(0);
});
