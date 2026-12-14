import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { worldOf } from "./storyboard-world.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

/**
 * Ticket 434 (Storyboard 20, step 1 from a Session page): the Session page's TopBar gains More,
 * whose first row, Add Idea…, opens the capture on the Session's own Workspace. The Session page
 * stays as it was, under the capture and after it.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const capture = (page: Page) => page.getByRole("dialog", { name: "Add an Idea" });
const field = (page: Page) => capture(page).getByRole("textbox", { name: "New Idea" });
const select = (page: Page) => capture(page).getByRole("combobox", { name: "Workspace" });
const more = (page: Page) => page.getByRole("button", { name: "More", exact: true });
const addRow = (page: Page) => page.getByRole("menuitem", { name: "Add Idea…" });

/** alpha with an Idea's Session running, and beta, which this Device last added to. */
async function sessionInAlpha(page: Page) {
  const world = worldOf(h);
  const alpha = await world.workspace("alpha");
  const beta = await world.workspace("beta");
  const exporting = await world.idea(alpha, "Export to CSV");
  await world.move(exporting, "Build", "Grill");
  const session = await world.sessionOf(exporting);
  // The Device's likely Workspace is beta, so the Select can only show alpha by the Session.
  await page.addInitScript((id) => {
    localStorage.setItem(
      "k-factory.last-added-workspace",
      JSON.stringify({ v: 1, value: id }),
    );
  }, beta);
  return { alpha, beta, session };
}

async function ideasOf(workspaceId: string): Promise<string[]> {
  const { ideas } = await h.state();
  return ideas
    .filter((idea) => idea.workspaceId === workspaceId)
    .map((idea) => idea.title);
}

test("from a Session page, More and Add Idea… add to the Session's Workspace, and the page stays", async ({
  page,
}) => {
  const { alpha, session } = await sessionInAlpha(page);
  await page.goto(`${h.base}/s/${session}`);
  const title = page.getByRole("heading", { name: "Export to CSV", level: 1 });
  await expect(title).toBeVisible();

  await more(page).click();
  // Add Idea… is More's first row (ticket 263 adds the rest under it).
  await expect(page.getByRole("menuitem").first()).toHaveText("Add Idea…");
  await addRow(page).click();
  await expect(capture(page)).toBeVisible();
  await expect(field(page)).toBeFocused();
  await expect(select(page)).toHaveText("alpha");
  await field(page).fill("Stream the export");
  await capture(page).getByRole("button", { name: "Add Idea", exact: true }).click();
  await expect(capture(page).getByRole("status")).toHaveText(
    "Added to alpha's Idea queue",
  );
  await expect.poll(() => ideasOf(alpha)).toContain("Stream the export");

  await capture(page).getByRole("button", { name: "Done", exact: true }).click();
  await expect(capture(page)).toBeHidden();
  await expect(page).toHaveURL(`${h.base}/s/${session}`);
  await expect(title).toBeVisible();
});

test("Back closes the capture onto the Session page, and Back again goes on as before", async ({
  page,
}) => {
  const { session } = await sessionInAlpha(page);
  await page.goto(`${h.base}/`);
  await page.goto(`${h.base}/s/${session}`);
  await more(page).click();
  await addRow(page).click();
  await expect(capture(page)).toBeVisible();
  await page.goBack();
  await expect(capture(page)).toBeHidden();
  await expect(page).toHaveURL(`${h.base}/s/${session}`);
  await expect(
    page.getByRole("heading", { name: "Export to CSV", level: 1 }),
  ).toBeVisible();
});

test("a Workspace Session's More adds to its own Workspace", async ({ page }) => {
  const world = worldOf(h);
  await world.workspace("alpha");
  const beta = await world.workspace("beta");
  const opened = await h.api<{ sessionId: string }>(
    "POST",
    `/api/workspaces/${beta}/skills-setup`,
  );
  await page.goto(`${h.base}/s/${opened.body.sessionId}`);
  await expect(
    page.getByRole("heading", { name: "Skills setup", level: 1 }),
  ).toBeVisible();
  await more(page).click();
  await addRow(page).click();
  await expect(select(page)).toHaveText("beta");
});

test("More's menu floats at shadow-floating, and its rows and button are 44 px on touch", async ({
  page,
}) => {
  const { session } = await sessionInAlpha(page);
  await page.goto(`${h.base}/s/${session}`);
  expect(tapLength((await more(page).boundingBox())?.height)).toBeGreaterThanOrEqual(
    TAP_TARGET,
  );
  await more(page).click();
  const menu = page.getByRole("menu");
  await expect(menu).toHaveClass(/shadow-floating/);
  await expect(menu).toHaveClass(/bg-shade-raised/);
  await menu.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );
  // Its laid-out height: under the popper's transform its box reads 43.999996 on a phone's 2.625
  // pixel ratio from float rounding alone.
  const rowHeight = await addRow(page).evaluate((row) => getComputedStyle(row).height);
  expect(tapLength(Number.parseFloat(rowHeight))).toBeGreaterThanOrEqual(TAP_TARGET);
});

test("a tap outside closes More and changes nothing, and the page answers taps after the capture", async ({
  page,
}) => {
  const { session } = await sessionInAlpha(page);
  await page.goto(`${h.base}/s/${session}`);
  // The TopBar's arrow lies outside the menu: a tap there only closes it (Storyboard 11, step 2).
  // Measured first, since the open menu hides the page under it from the accessibility tree.
  const arrow = await page.getByRole("button", { name: "Up", exact: true }).boundingBox();
  if (!arrow) throw new Error("the TopBar's arrow has no box");
  await more(page).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.touchscreen.tap(arrow.x + arrow.width / 2, arrow.y + arrow.height / 2);
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(page).toHaveURL(`${h.base}/s/${session}`);

  await more(page).click();
  await addRow(page).click();
  await capture(page).getByRole("button", { name: "Done", exact: true }).click();
  await expect(capture(page)).toBeHidden();
  // Nothing the menu or the Dialog set is left holding the page.
  await expect(page.locator("body")).not.toHaveCSS("pointer-events", "none");
  await more(page).click();
  await expect(page.getByRole("menu")).toBeVisible();
});
