import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { groundOf, shadowed, shadowOf, token } from "./elevation.ts";
import { openGrillSession } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 351 (Storyboards 1 to 4, each step's "Elevation and shade" row; design language 1.5):
 * Home's Workspace cards and the board's chips rest at `shadow-resting`, the Idea sheet floats
 * at `shadow-overlay` with its header on `shade-band`, and a Session's foot stands on
 * `shade-band`, with its view switch floating at `shadow-floating` (ticket 814). Nothing else in
 * these steps casts a shadow. Light and dark.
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

    // Home: the Workspace card rests on `card`, as the tiles do (ticket 839); nothing else
    // stands off the page.
    await page.goto(h.base);
    const card = page.locator('[data-slot="workspace-card"] [data-slot="card"]');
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

  test(`in ${scheme}, a Session's foot stands on a band in both views, and only its floating view switch casts a shadow`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openGrillSession(h, page);
    const band = await token(page, "background-color", "var(--shade-band)");
    const floating = await token(page, "box-shadow", "var(--elevation-floating)");
    // The TUI view's foot is its key row, on the band.
    const keys = page.getByRole("group", { name: "Extra keys" });
    await expect(keys).toBeVisible();
    expect(await groundOf(keys)).toBe(band);
    // The view switch floats, at the floating level, as a Popover does (design language 1.5).
    const viewSwitch = page.locator('[data-slot="view-switch"]');
    await expect(viewSwitch).toBeVisible();
    expect(await shadowOf(viewSwitch)).toBe(floating);
    expect(await shadowed(page)).toEqual(["view-switch"]);
    // The Chat view's foot is the Compose field over the same band.
    await page.getByRole("radio", { name: "Chat" }).click();
    const compose = page.getByRole("form", { name: "Compose field" });
    await expect(compose).toBeVisible();
    expect(await groundOf(compose)).toBe(band);
    expect(await shadowed(page)).toEqual(["view-switch"]);
  });
}
