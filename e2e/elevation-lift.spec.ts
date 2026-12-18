import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";

/**
 * Ticket 351 (design language 1.5, "Smooth"; 1.6 rules 1, 3 and 12): under a mouse, Home's
 * Workspace card and the board's chip lift from `shadow-resting` to `shadow-raised` by fading in
 * a pre-drawn layer while they move by transform. No box-shadow animates and nothing shifts.
 */
let h: Harness;

test.beforeEach(async ({ context, isMobile }) => {
  test.skip(isMobile, "a mouse lifts it");
  await recordMotion(context);
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h?.close();
});

/** How far the raised layer behind `locator` has faded in, 0 to 1. */
const raisedLayer = (locator: Locator) =>
  locator.evaluate((element) => Number(getComputedStyle(element, "::before").opacity));
const raisedShadow = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element, "::before").boxShadow);

async function liftsUnderTheMouse(page: Page, surface: Locator) {
  await expect(surface).toBeVisible();
  await page.waitForTimeout(900);
  // The raised shadow is drawn already, behind the surface, and shows only under the mouse.
  expect(await raisedShadow(surface)).not.toBe("none");
  expect(await raisedLayer(surface)).toBe(0);
  const before = (await recorded(page)).length;
  const shift = await shiftDuring(page, async () => {
    await surface.hover();
    await expect.poll(() => raisedLayer(surface)).toBe(1);
  });
  expect(shift).toBeLessThan(0.001);
  expect(outsideTheRule((await recorded(page)).slice(before))).toEqual([]);
}

test("a Workspace card on Home lifts to raised under a mouse, by opacity and transform", async ({
  page,
}) => {
  await h.api("POST", "/api/workspaces", { folder: h.project });
  await page.goto(h.base);
  await liftsUnderTheMouse(
    page,
    page.locator('[data-slot="workspace-card"] [data-slot="card"]'),
  );
});

test("a chip on the board lifts to raised under a mouse, by opacity and transform", async ({
  page,
}) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Share sheet" });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await liftsUnderTheMouse(
    page,
    page.getByRole("button", { name: "Share sheet", exact: true }),
  );
});
