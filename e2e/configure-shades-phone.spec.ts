import { resolve } from "node:path";
import { expect, type Locator, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { groundOf, shadowed, shadowOf, token } from "./elevation.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 356 (Storyboards 14 to 17, each step's "Elevation and shade" row; design language 1.5):
 * Configure's places take their levels and shades. New Workspace's Dialog floats at
 * `shadow-overlay` on `shade-raised`, its folder rows a `shade-inset` well with its border; the
 * Workspace settings sheet and a Stage's editor float at `shadow-overlay`, their headers on
 * `shade-band`, and their lists at `shadow-floating`; a Stage's Prompt and Return Prompt are
 * `shade-inset` wells with their borders. Nothing inside what floats stands higher than it, and
 * the picked Settings tab is never raised. The Design page's Sections index rests at
 * `shadow-resting` on `card`, under its sticky bar on `shade-band` (Storyboard 18). Light and
 * dark.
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

const borderWidth = (locator: Locator) =>
  locator.evaluate((element) =>
    Number.parseFloat(getComputedStyle(element).borderTopWidth),
  );

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, New Workspace floats on the raised face, its folder rows a well`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await h.api("POST", "/api/workspaces", { folder: h.project });
    await page.goto(h.base);
    await page.getByRole("button", { name: "New Workspace", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "New Workspace" });
    await expect(dialog.getByRole("list", { name: "Folders" })).toBeVisible();
    await page.waitForTimeout(600);
    expect(await shadowOf(dialog)).toBe(
      await token(page, "box-shadow", "var(--elevation-overlay)"),
    );
    expect(await groundOf(dialog)).toBe(
      await token(page, "background-color", "var(--shade-raised)"),
    );
    const rows = dialog.locator('[data-slot="folder-rows"]');
    expect(await groundOf(rows)).toBe(
      await token(page, "background-color", "var(--shade-inset)"),
    );
    expect(await borderWidth(rows)).toBeGreaterThanOrEqual(1);
    // Nothing in the Dialog stands off it.
    expect((await shadowed(page)).filter((what) => what !== "card")).toEqual([
      "dialog-content",
    ]);
  });

  test(`in ${scheme}, Workspace settings floats with its header on a band, and its list floats over it`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
      folder: h.project,
    });
    await page.goto(`${h.base}/w/${ws.body.id}`);
    await page.getByRole("button", { name: "Workspace settings" }).click();
    const sheet = page.getByRole("dialog").filter({ hasText: "Workspace settings" });
    await untilSheetRests(page);
    expect(await shadowOf(sheet)).toBe(
      await token(page, "box-shadow", "var(--elevation-overlay)"),
    );
    expect(await groundOf(sheet.locator('[data-slot="sheet-header"]'))).toBe(
      await token(page, "background-color", "var(--shade-band)"),
    );
    expect(await shadowed(page)).toEqual(["drawer-popup"]);
    await sheet.getByRole("combobox", { name: "Override a Stage" }).click();
    const list = page.locator('[data-slot="combobox-content"]');
    await expect(list).toBeVisible();
    expect(await shadowOf(list)).toBe(
      await token(page, "box-shadow", "var(--elevation-floating)"),
    );
  });

  test(`in ${scheme}, a Stage's editor floats with its header on a band, its Prompts wells`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${h.base}/settings`);
    // The picked tab is Selected, never raised.
    await expect(page.getByRole("tab", { selected: true })).toBeVisible();
    expect(await shadowOf(page.getByRole("tab", { selected: true }))).toBe("none");
    // Grill carries on its conversation, so it has a Return Prompt too.
    await page
      .getByRole("list", { name: "Stages" })
      .getByRole("link", { name: /^Grill / })
      .click();
    const editor = page.getByRole("dialog", { name: "Grill" });
    await untilSheetRests(page);
    expect(await shadowOf(editor)).toBe(
      await token(page, "box-shadow", "var(--elevation-overlay)"),
    );
    expect(await groundOf(editor.locator('[data-slot="sheet-header"]'))).toBe(
      await token(page, "background-color", "var(--shade-band)"),
    );
    const inset = await token(page, "background-color", "var(--shade-inset)");
    for (const label of ["Prompt", "Return Prompt"]) {
      const field = editor.getByLabel(label, { exact: true });
      expect(await groundOf(field), label).toBe(inset);
      expect(await borderWidth(field), label).toBeGreaterThanOrEqual(1);
    }
    expect(await shadowed(page)).toEqual(["drawer-popup"]);
  });

  test(`in ${scheme}, the Design page's index rests under its bar's band`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${h.base}/settings/design`);
    const index = page
      .getByRole("navigation", { name: "Sections" })
      .locator('[data-glide="index"]');
    await expect(index).toBeVisible();
    expect(await shadowOf(index)).toBe(
      await token(page, "box-shadow", "var(--elevation-resting)"),
    );
    expect(await groundOf(index)).toBe(
      await token(page, "background-color", "var(--card)"),
    );
    expect(await groundOf(page.locator('[data-slot="design-bar"]'))).toBe(
      await token(page, "background-color", "var(--shade-band)"),
    );
  });
}
