import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { pickFolder } from "./folders.ts";
import { longestBlockDuring, outsideTheRule, recorded, recordMotion } from "./motion.ts";

/**
 * Ticket 402 (spec #173): Workspace settings is a sheet at `/w/:id/settings` (Storyboard 15,
 * step 2), and the phone's Back closes the New Workspace Dialog (Storyboard 14, step 2). Ticket
 * 430: the sheet slides up with no frame blocking 100 ms, its Stages' Launch option Selects drawn
 * without their lists until each opens.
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

const historyLength = (page: Page) => page.evaluate(() => window.history.length);
const settingsSheet = (page: Page) =>
  page.getByRole("dialog").filter({ hasText: "Workspace settings" });
const newWorkspace = (page: Page) => page.getByRole("dialog", { name: "New Workspace" });

async function workspaceId(): Promise<string> {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  return ws.body.id;
}

test("Workspace settings opens at its address, and Back closes it onto the board", async ({
  page,
}) => {
  const id = await workspaceId();
  await page.goto(`${h.base}/w/${id}`);

  await page.getByRole("button", { name: "Workspace settings" }).click();

  await expect(page).toHaveURL(`${h.base}/w/${id}/settings`);
  await expect(settingsSheet(page)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/w/${id}`);
  await expect(settingsSheet(page)).toHaveCount(0);
});

test("a link to Workspace settings opens it, and its Close leaves the board with no extra entry", async ({
  page,
}) => {
  const id = await workspaceId();
  await page.goto(`${h.base}/w/${id}/settings`);
  await expect(settingsSheet(page)).toBeVisible();
  const before = await historyLength(page);

  await settingsSheet(page).getByRole("button", { name: "Close", exact: true }).click();

  await expect(page).toHaveURL(`${h.base}/w/${id}`);
  await expect(settingsSheet(page)).toHaveCount(0);
  expect(await historyLength(page)).toBe(before);
});

test("Back closes the New Workspace Dialog and stays on Home", async ({ page }) => {
  await page.goto(h.base);
  await page.getByRole("button", { name: "New Workspace", exact: true }).click();
  await expect(newWorkspace(page)).toBeVisible();

  await page.goBack();

  await expect(newWorkspace(page)).toHaveCount(0);
  await expect(page).toHaveURL(`${h.base}/`);
  await expect(
    page.getByRole("button", { name: "New Workspace", exact: true }),
  ).toBeVisible();
});

test("the Dialog's own Close leaves nothing behind, and Create puts the board in its place", async ({
  page,
}) => {
  const id = await workspaceId();
  // The Dialog opens beside the Workspace there is, in projects, where beta waits.
  mkdirSync(join(dirname(h.project), "beta"));
  await page.goto(`${h.base}/w/${id}`);
  await page.goto(h.base);
  await page.getByRole("button", { name: "New Workspace", exact: true }).click();
  await newWorkspace(page).getByRole("button", { name: "Close", exact: true }).click();
  await expect(newWorkspace(page)).toHaveCount(0);

  // Create opens the new board in the Dialog's place: Back from it goes Home, Dialog shut.
  await page.getByRole("button", { name: "New Workspace", exact: true }).click();
  await pickFolder(newWorkspace(page), "beta");
  await page.getByRole("button", { name: "Create Workspace" }).click();
  await expect(page).toHaveURL(/\/w\/[^/]+$/);
  expect(page.url()).not.toContain(id);
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/`);
  await expect(newWorkspace(page)).toHaveCount(0);

  // And Back from Home goes to the board before, past both Dialogs.
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/w/${id}`);
});

/** How late the stand-in for a busy phone draws each page change. */
const LATE_MS = 300;

test("Create lands the board once, even while the page change is still drawing", async ({
  page,
}) => {
  // A busy phone draws the page change late (issue 443): the View Transition's change runs a
  // moment after the history entry has already moved, while Home is still on the page.
  await page.addInitScript((late) => {
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = ((change: () => void) =>
      start(() => new Promise((done) => setTimeout(done, late)).then(change))) as never;
  }, LATE_MS);
  const id = await workspaceId();
  mkdirSync(join(dirname(h.project), "beta"));
  await page.goto(`${h.base}/w/${id}`);
  await page.goto(h.base);
  await page.getByRole("button", { name: "New Workspace", exact: true }).click();
  await pickFolder(newWorkspace(page), "beta");
  await page.getByRole("button", { name: "Create Workspace" }).click();
  await expect(page).toHaveURL(/\/w\/[^/]+$/);
  // Every page change drawn, a late second one too, before Back.
  await page.waitForTimeout(2 * LATE_MS);
  // Back from the new board comes Home in one step: no second entry for the same board.
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/`);
  await expect(
    page.getByRole("button", { name: "New Workspace", exact: true }),
  ).toBeVisible();
});

test("Create's board takes the Dialog's one entry, though Home draws again while it crosses over", async ({
  page,
}) => {
  const id = await workspaceId();
  mkdirSync(join(dirname(h.project), "beta"));
  await page.goto(`${h.base}/w/${id}`);
  await page.goto(h.base);
  await page.getByRole("button", { name: "New Workspace", exact: true }).click();
  await pickFolder(newWorkspace(page), "beta");
  // A crossover whose old page takes a while to capture, as under load: Home is still drawn,
  // and draws again when the state changes, while its board waits to cross over.
  await page.evaluate(() => {
    const cross = document.startViewTransition.bind(document);
    document.startViewTransition = ((update: () => void) =>
      cross(async () => {
        await new Promise((done) => setTimeout(done, 1500));
        update();
      })) as typeof document.startViewTransition;
  });
  const entries = await historyLength(page);

  await page.getByRole("button", { name: "Create Workspace" }).click();
  await expect(page).toHaveURL(/\/w\/[^/]+$/);
  // The state changes while the crossover waits, so Home draws again.
  await h.api("POST", `/api/workspaces/${id}/ideas`, { title: "Drawn again" });
  await expect(page.locator("html[data-page-move]")).toHaveCount(0, { timeout: 10_000 });

  expect(
    await historyLength(page),
    "the board took the Dialog's entry, adding none",
  ).toBe(entries);
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/`);
});

test("opening Workspace settings over the seeded Stages blocks no frame for 100 ms", async ({
  page,
}) => {
  const id = await workspaceId();
  expect((await h.state()).stages.length).toBeGreaterThanOrEqual(14);
  await page.goto(`${h.base}/w/${id}`);
  await expect(page.getByRole("button", { name: "Workspace settings" })).toBeVisible();

  const blocked = await longestBlockDuring(page, async () => {
    await page.getByRole("button", { name: "Workspace settings" }).tap();
    await expect(settingsSheet(page)).toBeVisible();
  });

  expect(blocked, "no frame of the sheet's opening blocks 100 ms").toBeLessThan(100);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("a Stage's Override shows the Pipeline's value until one is chosen, and saves the choice", async ({
  page,
}) => {
  const id = await workspaceId();
  const grill = (await h.state()).stages.find((stage) => stage.name === "Grill");
  await page.goto(`${h.base}/w/${id}/settings`);
  await settingsSheet(page).getByRole("combobox", { name: "Override a Stage" }).click();
  await page.getByRole("option", { name: /^Grill/ }).click();
  const model = settingsSheet(page).locator(`#override-${grill?.id}-model`);
  await expect(model).toHaveText(`Pipeline (${grill?.launch.model})`);

  await model.click();
  await page.getByRole("option", { name: "haiku", exact: true }).click();

  await expect(model).toHaveText("haiku");
  await expect
    .poll(async () => (await h.state()).workspaces.find((w) => w.id === id)?.overrides)
    .toEqual({ [grill?.id ?? ""]: { model: "haiku" } });
  await model.click();
  await page.getByRole("option", { name: `Pipeline (${grill?.launch.model})` }).click();
  await expect(model).toHaveCount(0);
  await expect
    .poll(async () => (await h.state()).workspaces.find((w) => w.id === id)?.overrides)
    .toEqual({});
});
