import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";

/**
 * Ticket 359 (Storyboards 16 and 17, step 2): Settings opens in two Tabs, Pipeline and
 * k-factory, named in its address. The Device reopens the tab last picked; picking one is a
 * step the phone's Back undoes.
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

const tabs = (page: Page) => page.getByRole("tablist", { name: "Settings" });
const tab = (page: Page, name: "Pipeline" | "k-factory") =>
  tabs(page).getByRole("tab", { name, exact: true });

test("a link to the k-factory tab shows Appearance and the Version's last Update in the first screen", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings?tab=k-factory`);
  await expect(tab(page, "k-factory")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("radiogroup", { name: "Appearance" })).toBeInViewport({
    ratio: 1,
  });
  const version = page.getByRole("region", { name: "Version" });
  // The last Update's line, its status region; the commit's subject may say "update" too.
  await expect(version.getByRole("status")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("list", { name: "Stages" })).toHaveCount(0);
});

test("on an iPhone's 390 x 664 screen the k-factory tab's first screen holds Show the design language whole (issue 685)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(`${h.base}/settings?tab=k-factory`);
  await expect(tab(page, "k-factory")).toHaveAttribute("aria-selected", "true");
  const show = page.getByRole("button", { name: "Show the design language" });
  await expect(show).toBeVisible();
  // Measured once the sections have risen into place.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((each) => each.timeline === document.timeline)
        .map((each) => each.finished.catch(() => undefined)),
    ),
  );
  await expect(show).toBeInViewport({ ratio: 1 });
});

test("switching tabs shifts nothing, animates only opacity and transform, and Back returns to the tab before", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings?tab=pipeline`);
  await expect(page.getByRole("list", { name: "Stages" })).toBeVisible();
  await page.waitForTimeout(800);

  const shift = await shiftDuring(page, () => tab(page, "k-factory").click());
  expect(shift).toBeLessThan(0.001);
  await expect(page).toHaveURL(`${h.base}/settings?tab=k-factory`);
  await expect(page.getByRole("radiogroup", { name: "Appearance" })).toBeVisible();
  expect(outsideTheRule(await recorded(page))).toEqual([]);

  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/settings?tab=pipeline`);
  await expect(tab(page, "Pipeline")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("list", { name: "Stages" })).toBeVisible();
});

test("the Device reopens Settings on the tab last picked, and a link naming a tab opens it", async ({
  page,
}) => {
  await page.goto(`${h.base}/`);
  await page.getByRole("button", { name: "Settings" }).click();
  // The first time, Pipeline, and the address names it.
  await expect(page).toHaveURL(`${h.base}/settings?tab=pipeline`);
  await expect(tab(page, "Pipeline")).toHaveAttribute("aria-selected", "true");

  await tab(page, "k-factory").click();
  await expect(page).toHaveURL(`${h.base}/settings?tab=k-factory`);
  // Up leaves Settings in one step, past its own tab steps.
  await page.getByRole("button", { name: "Up", exact: true }).click();
  await expect(page).toHaveURL(`${h.base}/`);
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page).toHaveURL(`${h.base}/settings?tab=k-factory`);
  await expect(tab(page, "k-factory")).toHaveAttribute("aria-selected", "true");

  // A bare link opens the remembered tab, named in its address.
  await page.goto(`${h.base}/settings`);
  await expect(page).toHaveURL(`${h.base}/settings?tab=k-factory`);
  // A link naming a tab opens that one.
  await page.goto(`${h.base}/settings?tab=pipeline`);
  await expect(tab(page, "Pipeline")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("list", { name: "Stages" })).toBeVisible();
});

test("the Pipeline tab shows no default Button, and a Stage's editor closes back onto it", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings?tab=pipeline`);
  await expect(page.getByRole("list", { name: "Stages" })).toBeVisible();
  await expect(page.locator('[data-slot=button][data-variant="default"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add Stage" })).toHaveAttribute(
    "data-variant",
    "outline",
  );

  await page.getByRole("link", { name: /^Grill/ }).click();
  const editor = page.getByRole("dialog", { name: "Grill" });
  await expect(editor).toBeVisible();
  await editor.getByRole("button", { name: "Close", exact: true }).click();
  await expect(editor).toHaveCount(0);
  await expect(page).toHaveURL(`${h.base}/settings?tab=pipeline`);
  await expect(tab(page, "Pipeline")).toHaveAttribute("aria-selected", "true");
});
