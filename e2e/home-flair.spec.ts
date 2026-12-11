import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { computedColour } from "./colour.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";

/**
 * Ticket 240 (spec 238, ADR 0046), on a wide screen with a mouse: a Workspace card on Home
 * lifts 1 px and a Decor glow fades in behind it, it doesn't press in, and it keeps its focus
 * ring (design language 1.5).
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

async function home(page: import("@playwright/test").Page) {
  await h.api("POST", "/api/workspaces", { folder: h.project });
  await page.goto(h.base);
  const card = page.getByRole("main").getByRole("listitem").locator('[data-slot="card"]');
  await card.waitFor();
  await page.waitForTimeout(800);
  return card;
}

test("under a mouse a card lifts 1 px and a Decor glow fades in, and it doesn't press in", async ({
  page,
}) => {
  const card = await home(page);
  const glow = card.locator(".decor-glow");
  await expect(glow).toHaveCSS("opacity", "0");
  expect(await glow.getAttribute("aria-hidden")).toBe("true");

  const shift = await shiftDuring(page, () => card.hover());
  expect(shift).toBeLessThan(0.001);
  await expect(card).toHaveCSS("translate", "0px -1px");
  await expect(glow).toHaveCSS("opacity", "1");
  // The glow is Decor blue at the wash alpha, no status hue.
  expect(await glow.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    await computedColour(
      page,
      "color-mix(in oklch, var(--decor-blue) calc(var(--decor-wash-alpha) * 100%), transparent)",
    ),
  );

  await page.mouse.down();
  await page.waitForTimeout(150);
  await expect(card).toHaveCSS("scale", "none");
  await page.mouse.up();

  const moved = await recorded(page);
  expect(
    moved.filter((each) => each.on === "card").flatMap((each) => each.properties),
  ).toContain("translate");
  expect(outsideTheRule(moved)).toEqual([]);
});

test("a card keeps its focus ring from the keyboard", async ({ page }) => {
  const card = await home(page);
  await page.getByRole("button", { name: "alpha", exact: true }).focus();
  await expect(card).toHaveCSS("border-color", await computedColour(page, "var(--ring)"));
});
