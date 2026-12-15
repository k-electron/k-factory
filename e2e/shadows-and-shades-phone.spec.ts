import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 351 (Storyboards 1 to 4, each step's "Elevation and shade" row; design language 1.5):
 * Home's Workspace cards and the board's chips rest at `shadow-resting`, the Idea sheet floats
 * at `shadow-overlay` with its header on `shade-band`, and a Session's foot stands on
 * `shade-band`. Nothing else in these steps casts a shadow. Light and dark.
 */
let h: Harness;

test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A token's value as the page computes it, through a probe that wears it. */
const token = (page: Page, property: "box-shadow" | "background-color", value: string) =>
  page.evaluate(
    ([property, value]) => {
      const probe = document.createElement("div");
      probe.style.setProperty(property, value);
      document.body.append(probe);
      const computed = getComputedStyle(probe).getPropertyValue(property);
      probe.remove();
      return computed;
    },
    [property, value] as const,
  );
/**
 * An element's shadow, less the transparent layers Tailwind keeps for its rings: what it casts.
 */
const shadowOf = (locator: Locator) =>
  locator.evaluate((element) =>
    getComputedStyle(element)
      .boxShadow.split(/,(?![^(]*\))/)
      .map((part) => part.trim())
      .filter((part) => !part.startsWith("rgba(0, 0, 0, 0)"))
      .join(", "),
  );
const groundOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).backgroundColor);

/**
 * Each drawn element that casts a shadow, by what it is, rings left out: a focus ring is a
 * box-shadow with no offset and no blur, and marks focus, not a level.
 */
const shadowed = (page: Page) =>
  page.evaluate(() => {
    const ringOnly = (shadow: string) =>
      shadow
        .split(/,(?![^(]*\))/)
        .every((part) => /\b0px 0px 0px\b/.test(part) || /rgba\(0, 0, 0, 0\)/.test(part));
    return [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((element) => element.getClientRects().length > 0)
      .filter((element) => {
        const shadow = getComputedStyle(element).boxShadow;
        return shadow !== "none" && !ringOnly(shadow);
      })
      .map(
        (element) =>
          element.getAttribute("data-slot") ??
          (element.getAttribute("data-glide")?.startsWith("idea:") ? "chip" : null) ??
          element.getAttribute("aria-label") ??
          element.tagName.toLowerCase(),
      );
  });

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, Home's cards and the board's chips rest, the sheet floats, a Session's foot is a band`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
      folder: h.project,
    });
    await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Share sheet" });
    const resting = () => token(page, "box-shadow", "var(--elevation-resting)");

    // Home: the Workspace card rests on `card`; nothing else stands off the page.
    await page.goto(h.base);
    const card = page.locator('[data-slot="card"]').first();
    await expect(card).toBeVisible();
    expect(await shadowOf(card)).toBe(await resting());
    expect(await groundOf(card)).toBe(
      await token(page, "background-color", "var(--card)"),
    );
    expect(new Set(await shadowed(page))).toEqual(new Set(["card"]));

    // The board: the chip rests; the Stops and the queue's well cast none.
    await page.goto(`${h.base}/w/${ws.body.id}`);
    const chip = page.getByRole("button", { name: "Share sheet", exact: true });
    await expect(chip).toBeVisible();
    await page.waitForTimeout(900);
    expect(await shadowOf(chip)).toBe(await resting());
    expect(new Set(await shadowed(page))).toEqual(new Set(["chip"]));

    // The Idea sheet floats at overlay; its header stands on a band.
    await chip.click();
    await untilSheetRests(page);
    const sheet = page.getByRole("dialog");
    expect(await shadowOf(sheet)).toBe(
      await token(page, "box-shadow", "var(--elevation-overlay)"),
    );
    const header = sheet.locator('[data-slot="sheet-header"]');
    expect(await groundOf(header)).toBe(
      await token(page, "background-color", "var(--shade-band)"),
    );
    expect(await shadowed(page)).not.toContain("card");
  });

  test(`in ${scheme}, a Session's foot stands on a band in both views, and nothing casts a shadow`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openGrillSession(h, page);
    const band = await token(page, "background-color", "var(--shade-band)");
    // The view switch's band, and over it the Terminal view's key row.
    const viewBand = page.locator('[data-slot="view-band"]');
    await expect(viewBand).toBeVisible();
    expect(await groundOf(viewBand)).toBe(band);
    const keys = page.getByRole("group", { name: "Typing keys" });
    await expect(keys).toBeVisible();
    expect(await groundOf(keys)).toBe(band);
    expect(await shadowed(page)).toEqual([]);
    // The Reading view's foot is the Compose field over the same band.
    await page.getByRole("radio", { name: "Reading" }).click();
    const compose = page.getByRole("form", { name: "Compose field" });
    await expect(compose).toBeVisible();
    expect(await groundOf(compose)).toBe(band);
    expect(await shadowed(page)).toEqual([]);
  });
}
