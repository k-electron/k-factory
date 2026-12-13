import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { ELEVATION_LEVELS, SHADE_TOKENS } from "../web/src/designLanguage.ts";
import { backdropContrast } from "./colour.ts";
import {
  longestBlockDuring,
  outsideTheRule,
  recorded,
  recordMotion,
  shiftDuring,
} from "./motion.ts";

/**
 * Ticket 283 (spec 280, ADR 0048): Settings → Design shows the Owner's ask for shadows as well as shading: a
 * card at each elevation level and each shade with its top-lit shading, text and a status marker
 * on each, in light and dark side by side. Phone first, Chromium only (design language 1.6).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

const SCHEMES = ["Light", "Dark"] as const;

const depth = (page: Page) =>
  page
    .getByRole("region", { name: "1.5 Shape and elevation", exact: true })
    .getByRole("group", { name: "Elevation and shades" });

/** What `property` set to `css` computes to inside `where`, which may be light or dark. */
const computedIn = (
  where: Locator,
  property: "boxShadow" | "backgroundColor",
  css: string,
) =>
  where.evaluate(
    (el, [property, css]) => {
      const probe = document.createElement("div");
      probe.style[property as "boxShadow"] = css as string;
      el.append(probe);
      const computed = getComputedStyle(probe)[property as "boxShadow"];
      probe.remove();
      return computed;
    },
    [property, css],
  );

const style = (item: Locator) =>
  item.evaluate((el) => ({
    shadow: getComputedStyle(el).boxShadow,
    face: getComputedStyle(el).backgroundColor,
  }));

test("each level and shade shows in light and dark, side by side", async ({ page }) => {
  await page.goto(`${h.base}/settings/design`);
  const shadows: Record<string, string[]> = {};
  for (const scheme of SCHEMES) {
    const column = depth(page).getByRole("group", { name: scheme, exact: true });
    await column.scrollIntoViewIfNeeded();
    const levels = column.getByRole("list", { name: "Elevation" }).getByRole("listitem");
    await expect(levels).toHaveCount(ELEVATION_LEVELS.length);
    shadows[scheme] = [];
    for (const [at, level] of ELEVATION_LEVELS.entries()) {
      const item = levels.nth(at);
      // Text and a status marker on each.
      await expect(item.getByText(/./).first()).toBeVisible();
      await expect(item.locator("[data-marker]")).toBeVisible();
      const token = await computedIn(column, "boxShadow", `var(--elevation-${level})`);
      const { shadow, face } = await style(item);
      expect(token).not.toBe("none");
      expect(shadow, level).toContain(token);
      shadows[scheme].push(token);
      // At raised and above a surface stands on the raised face: in dark a step lighter.
      if (level !== "resting")
        expect(face, level).toBe(
          await computedIn(column, "backgroundColor", "var(--shade-raised)"),
        );
    }
    expect(new Set(shadows[scheme]).size).toBe(ELEVATION_LEVELS.length);

    const shades = column.getByRole("list", { name: "Shades" }).getByRole("listitem");
    await expect(shades).toHaveCount(SHADE_TOKENS.length * 2);
    for (const [at, token] of SHADE_TOKENS.entries()) {
      const flat = shades.nth(at * 2);
      const lit = shades.nth(at * 2 + 1);
      await expect(flat.locator("[data-marker]")).toBeVisible();
      await expect(lit.locator("[data-marker]")).toBeVisible();
      expect((await style(flat)).face, token).toBe(
        await computedIn(column, "backgroundColor", `var(--${token})`),
      );
      const image = await lit.evaluate((el) => getComputedStyle(el).backgroundImage);
      expect(image, token).toMatch(/^linear-gradient/);
    }
  }
  // Each Appearance has its own shadows.
  expect(shadows.Light).not.toEqual(shadows.Dark);
});

test("text over each shade and shading reads at 4.5:1, light and dark", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);
  for (const scheme of SCHEMES) {
    const column = depth(page).getByRole("group", { name: scheme, exact: true });
    const shades = column.getByRole("list", { name: "Shades" }).getByRole("listitem");
    await expect(shades).toHaveCount(SHADE_TOKENS.length * 2);
    const count = await shades.count();
    for (let at = 0; at < count; at++) {
      for (const words of await shades.nth(at).locator("p").all()) {
        const { ratio } = await backdropContrast(words);
        expect(
          ratio,
          `${scheme} shade ${at}: ${await words.textContent()}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
});

test("a card doesn't lift on a phone, which has no hover, and switching Appearance shifts nothing", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);
  const card = depth(page).locator(".elevation-lift").first();
  await card.scrollIntoViewIfNeeded();
  expect(await card.evaluate((el) => getComputedStyle(el).translate)).toBe("none");

  const toggle = page.getByRole("radiogroup", { name: "Shown in" });
  const shown = (await page
    .locator("html")
    .evaluate((el) => el.classList.contains("dark")))
    ? "Light"
    : "Dark";
  // Switching redraws the whole Design page, which is the page's own cost; what is held to
  // 100 ms is drawing the levels and shades as they come into view.
  const shift = await shiftDuring(page, () =>
    toggle.getByRole("radio", { name: shown }).click(),
  );
  expect(shift).toBeLessThan(0.001);
  await page.locator("main").evaluate((main) => main.scrollTo({ top: 0 }));
  const blocked = await longestBlockDuring(page, async () => {
    await depth(page)
      .getByRole("group", { name: "Dark", exact: true })
      .scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
  });
  expect(blocked).toBeLessThan(100);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("a dialog's words read on its raised face when the Design page shows the other Appearance", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);
  const other = (await page
    .locator("html")
    .evaluate((el) => el.classList.contains("dark")))
    ? "Light"
    : "Dark";
  await page
    .getByRole("radiogroup", { name: "Shown in" })
    .getByRole("radio", { name: other })
    .click();
  await page
    .getByRole("region", { name: "2.3 Choosing and acting", exact: true })
    .getByRole("button", { name: "Delete Idea" })
    .click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(400);
  const { ratio } = await backdropContrast(dialog.getByRole("heading"));
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test("the Design page's Sections Button and Filter field stand flat, light and dark", async ({
  page,
}) => {
  // Issue 399 (design language 1.5, Edges): a control is no surface above the page, so its edge
  // is its border and it casts no shadow of its own.
  await page.goto(`${h.base}/settings/design`);
  const sections = page
    .locator('[data-slot="design-bar"]')
    .getByRole("link", { name: "Sections" });
  const filter = page.getByRole("navigation", { name: "Sections" }).getByLabel("Filter");
  for (const scheme of SCHEMES) {
    await page
      .getByRole("radiogroup", { name: "Shown in" })
      .getByRole("radio", { name: scheme })
      .click();
    for (const control of [sections, filter])
      await expect
        .poll(() => control.evaluate((el) => getComputedStyle(el).boxShadow), {
          message: scheme,
        })
        .toBe("none");
  }
});
