import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";

/**
 * Issue 835 (design language 1.5): only what floats casts a shadow. Under a mouse, Home's
 * Workspace card and the board's chip lift 1 px by transform and light their glow, but cast no
 * shadow at rest or lifted. Nothing shifts, and nothing moves outside the motion rule.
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

/** Every shadow on `locator` and the layers before and after it. */
const shadows = (locator: Locator) =>
  locator.evaluate((element) =>
    [null, "::before", "::after"].map((at) => getComputedStyle(element, at).boxShadow),
  );

async function liftsFlat(page: Page, surface: Locator) {
  await expect(surface).toBeVisible();
  // Away from it, and past the page's first draw and its rise.
  await page.mouse.move(0, 0);
  await page.waitForTimeout(900);
  expect(await shadows(surface)).toEqual(["none", "none", "none"]);
  const before = (await recorded(page)).length;
  const shift = await shiftDuring(page, async () => {
    await surface.hover();
    await expect
      .poll(() => surface.evaluate((element) => getComputedStyle(element).translate))
      .toBe("0px -1px");
  });
  expect(await shadows(surface)).toEqual(["none", "none", "none"]);
  expect(shift).toBeLessThan(0.001);
  expect(outsideTheRule((await recorded(page)).slice(before))).toEqual([]);
}

test("a Workspace card on Home lifts flat under a mouse, by transform", async ({
  page,
}) => {
  await h.api("POST", "/api/workspaces", { folder: h.project });
  await page.goto(h.base);
  await liftsFlat(
    page,
    page.locator('[data-slot="workspace-card"] [data-slot="card"]'),
  );
});

test("a chip on the board lifts flat under a mouse, by transform", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Share sheet" });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await liftsFlat(page, page.getByRole("button", { name: "Share sheet", exact: true }));
});

test("under reduced motion the lift is a colour change at hover, and nothing is 0 ms", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await h.api("POST", "/api/workspaces", { folder: h.project });
  await page.goto(h.base);
  const card = page.locator('[data-slot="workspace-card"] [data-slot="card"]');
  await expect(card).toBeVisible();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(900);
  const face = () =>
    card.evaluate((element) => getComputedStyle(element).backgroundColor);
  const before = await face();
  const since = (await recorded(page)).length;
  await card.hover();
  await expect.poll(face).not.toBe(before);
  expect(await card.evaluate((element) => getComputedStyle(element).translate)).toBe(
    "none",
  );
  expect(await shadows(card)).toEqual(["none", "none", "none"]);
  const moved = (await recorded(page)).slice(since);
  expect(moved.filter((each) => each.durationMs === 0)).toEqual([]);
  expect(outsideTheRule(moved)).toEqual([]);
});
