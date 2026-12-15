import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly } from "./engines.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";
import { untilSheetRests } from "./sheet.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * Ticket 358 (Storyboard 15, step 4): Home, arrived at from a delete, draws the deleted
 * Workspace's card where it was and lets it go: it fades out at `close` and the cards below
 * glide up by transform (design language 1.6, rule 4); under reduced motion it only fades
 * (rule 8). Any other arrival at Home draws no such card.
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

/** Three Workspaces, alpha first. */
async function three(): Promise<string> {
  const world = worldOf(h);
  const alpha = await world.workspace("alpha");
  await world.workspace("beta");
  await world.workspace("gamma");
  return alpha;
}

const leaving = (page: Page) =>
  page.locator('[data-slot="workspace-card"][aria-hidden="true"]', { hasText: "alpha" });
const card = (page: Page, name: string) =>
  page.locator('[data-slot="workspace-card"]:not([aria-hidden="true"])', {
    hasText: name,
  });

/** Opens alpha's settings and asks to delete it; what it returns then deletes it. */
async function askToDelete(page: Page, alpha: string) {
  await page.goto(h.base);
  await page.goto(`${h.base}/w/${alpha}`);
  await page.getByRole("button", { name: "Workspace settings" }).click();
  await untilSheetRests(page);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete Workspace" })
    .click();
  const confirm = page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete Workspace" });
  await expect(confirm).toBeVisible();
  return () => confirm.click();
}

test(
  "the deleted Workspace's card leaves Home where it was, and the next glides up",
  chromiumOnly("Chromium reports layout shifts"),
  async ({ page }) => {
    const alpha = await three();
    const confirm = await askToDelete(page, alpha);
    const shift = await shiftDuring(
      page,
      async () => {
        await confirm();
        await expect(page).toHaveURL(`${h.base}/`);
        // The card is drawn where it was, the first, and goes.
        await expect(leaving(page)).toBeAttached();
        await expect(leaving(page)).toHaveCount(0);
      },
      900,
    );
    expect(shift).toBeLessThan(0.001);
    const moved = await recorded(page);
    expect(outsideTheRule(moved)).toEqual([]);
    const cards = moved.filter((each) => each.on === "workspace-card");
    // It fades out, and the cards below slide up into its place.
    expect(cards.some((each) => each.properties.includes("opacity"))).toBe(true);
    expect(cards.some((each) => each.properties.includes("transform"))).toBe(true);
    // beta is first now: it took alpha's place.
    await expect(page.locator('[data-slot="workspace-card"]')).toHaveCount(2);
    await expect(page.locator('[data-slot="workspace-card"]').first()).toContainText(
      "beta",
    );
  },
);

test("under reduced motion the card only fades; nothing slides", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const alpha = await three();
  await (await askToDelete(page, alpha))();
  await expect(page).toHaveURL(`${h.base}/`);
  await expect(leaving(page)).toBeAttached();
  await expect(leaving(page)).toHaveCount(0);
  const cards = (await recorded(page)).filter((each) => each.on === "workspace-card");
  expect(cards.some((each) => each.properties.includes("opacity"))).toBe(true);
  expect(cards.filter((each) => each.properties.includes("transform"))).toEqual([]);
});

test("opening Home any other way draws no leaving card", async ({ page }) => {
  const alpha = await three();
  await page.goto(`${h.base}/w/${alpha}`);
  await h.api("DELETE", `/api/workspaces/${alpha}`);
  await page.goto(h.base);
  await expect(card(page, "beta")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(leaving(page)).toHaveCount(0);
  await page.reload();
  await expect(card(page, "beta")).toBeVisible();
  await expect(leaving(page)).toHaveCount(0);
});
