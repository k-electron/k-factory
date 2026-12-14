import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly, WHEEL } from "./engines.ts";
import { hostNotice } from "./host.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";

/**
 * Ticket 227: the Host notice slides in over the top of the page (ADR 0040), and on a phone it
 * covers the top of the board, the Idea queue's first line. While it shows, the page's
 * scroll area has room at its top as tall as the notice, so the Owner can scroll what it covers
 * out from under it; nothing moves by itself as the notice arrives or goes (design language
 * 1.6, rule 3).
 */
let h: Harness;
let workspaceId: string;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
  workspaceId = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  await h.api("POST", `/api/workspaces/${workspaceId}/ideas`, { title: "Dark mode" });
});

test.afterEach(async () => {
  await h.close();
});

/** Scrolls the page's content up as far as it goes, as a finger drags it down. */
async function scrollUp(page: Page) {
  const main = page.getByRole("main");
  const box = await main.boundingBox();
  if (!box) throw new Error("No main");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -2000);
}

/** Whether `element` sits wholly below the Host notice. */
async function clearOfTheNotice(page: Page, element: Locator) {
  const notice = await hostNotice(page).boundingBox();
  const box = await element.boundingBox();
  if (!notice || !box) throw new Error("Not laid out");
  return box.y >= notice.y + notice.height;
}

test(
  "what the Host notice covers on the board can be scrolled out from under it",
  chromiumOnly(WHEEL),
  async ({ page }) => {
    await page.goto(`${h.base}/w/${workspaceId}`);
    const field = page.getByLabel("New Idea");
    const chip = page.getByRole("button", { name: "Dark mode", exact: true });
    // The Idea queue's well puts its drag line under the notice, above the chips (ticket 259).
    const covered = page.getByText("Hold a chip, then drag it onto a Stop");
    await expect(field).toBeVisible();
    const before = await field.boundingBox();

    let back = async () => {};
    const arriving = await shiftDuring(page, async () => {
      const start = await h.down();
      await expect(hostNotice(page)).toBeVisible();
      back = async () => {
        await start();
        await expect(hostNotice(page)).toBeHidden({ timeout: 10_000 });
      };
    });
    expect(arriving).toBeLessThan(0.001);
    // Nothing moved by itself: the field is where it was, and the queue's line is under the notice.
    expect((await field.boundingBox())?.y).toBeCloseTo(before?.y ?? 0, 0);
    expect(await clearOfTheNotice(page, covered)).toBe(false);

    await scrollUp(page);
    const line = page
      .locator("form")
      .filter({ has: field })
      .getByText("Waits for the Host");
    await expect.poll(() => clearOfTheNotice(page, covered)).toBe(true);
    expect(await clearOfTheNotice(page, line)).toBe(true);
    // A tap lands on the chip, not the notice.
    await chip.click({ trial: true });
    await expect(chip).toBeInViewport();

    // As the notice goes, the content glides up into its place, by scrolling: nothing shifts.
    const going = await shiftDuring(page, back);
    expect(going).toBeLessThan(0.001);
    expect(outsideTheRule(await recorded(page))).toEqual([]);
    await expect
      .poll(async () => (await field.boundingBox())?.y)
      .toBeCloseTo(before?.y ?? 0, 0);
  },
);

test(
  "with the notice gone before the Owner scrolls, the page is as it was",
  chromiumOnly(WHEEL),
  async ({ page }) => {
    await page.goto(`${h.base}/w/${workspaceId}`);
    const field = page.getByLabel("New Idea");
    await expect(field).toBeVisible();
    const before = await field.boundingBox();
    const start = await h.down();
    await expect(hostNotice(page)).toBeVisible();
    const going = await shiftDuring(page, async () => {
      await start();
      await expect(hostNotice(page)).toBeHidden({ timeout: 10_000 });
    });
    expect(going).toBeLessThan(0.001);
    expect((await field.boundingBox())?.y).toBeCloseTo(before?.y ?? 0, 0);
    // No room is left behind: the content can't be scrolled down past its start.
    await scrollUp(page);
    expect((await field.boundingBox())?.y).toBeCloseTo(before?.y ?? 0, 0);
  },
);

test(
  "under reduced motion, the content fades back to its place as the notice goes",
  chromiumOnly(WHEEL),
  async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${h.base}/w/${workspaceId}`);
    const field = page.getByLabel("New Idea");
    await expect(field).toBeVisible();
    const before = await field.boundingBox();
    const start = await h.down();
    await expect(hostNotice(page)).toBeVisible();
    await scrollUp(page);
    await expect.poll(() => clearOfTheNotice(page, field)).toBe(true);

    const going = await shiftDuring(page, async () => {
      await start();
      await expect(hostNotice(page)).toBeHidden({ timeout: 10_000 });
    });
    expect(going).toBeLessThan(0.001);
    expect(outsideTheRule(await recorded(page))).toEqual([]);
    await expect
      .poll(async () => (await field.boundingBox())?.y)
      .toBeCloseTo(before?.y ?? 0, 0);
    await expect(page.getByRole("main")).toHaveCSS("opacity", "1");
  },
);
