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
  await page.mouse.move(0, 0);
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
  await liftsFlat(page, page.locator('[data-slot="card"]').first());
});

test("a chip on the board lifts flat under a mouse, by transform", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Share sheet" });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await liftsFlat(page, page.getByRole("button", { name: "Share sheet", exact: true }));
});
