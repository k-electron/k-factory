/**
 * Ticket 175: the terminal's key rows follow the pointer, not the width. A tablet held upright
 * is wider than a phone, but it is still touched, so its terminal has Esc, Tab, the arrows and
 * the rest.
 */
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test.describe("on a tablet, touched", () => {
  test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });

  test("the terminal shows its key rows", async ({ page }) => {
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    await openGrillSession(h, page);
    await expect(page.getByRole("button", { name: "Escape" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Tab", exact: true })).toBeVisible();
  });
});

test("with a mouse, a window as wide shows none", async ({ page, isMobile }) => {
  test.skip(isMobile, "the phone project's pointer is a finger");
  await page.setViewportSize({ width: 820, height: 1180 });
  await openGrillSession(h, page);
  await expect(page.getByRole("button", { name: "Escape" })).toHaveCount(0);
});
