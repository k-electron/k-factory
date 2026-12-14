import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { outsideTheRule, recorded, recordMotion } from "./motion.ts";

/**
 * Ticket 357 (Storyboard 15, step 2): Workspace settings lists only the Stages this Workspace
 * overrides, adds one by picking a Stage in Override a Stage, and names the Workspace in its title.
 * An Override's three Selects stack one a row on a phone, so no value is cut.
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

/** A Workspace on the harness's project folder, alpha; its id. */
async function workspaceId(): Promise<string> {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  return ws.body.id;
}

const sheetOf = (page: Page, name = "alpha") => page.getByRole("dialog", { name });

async function stage(name: string) {
  const found = (await h.state()).stages.find((each) => each.name === name);
  if (!found) throw new Error(`no Stage ${name}`);
  return found;
}

const overridesOf = async (id: string) =>
  (await h.state()).workspaces.find((w) => w.id === id)?.overrides;

/** The row of one Stage's Override, named by the Stage. */
const rowOf = (sheet: Locator, name: string) => sheet.getByRole("group", { name });

test("with no Overrides, the sheet says every Stage follows the Pipeline, Delete in its first screen", async ({
  page,
}) => {
  const id = await workspaceId();
  await page.goto(`${h.base}/w/${id}/settings`);
  const sheet = sheetOf(page);
  await expect(sheet.getByText("Every Stage follows the Pipeline.")).toBeVisible();
  await expect(
    sheet.getByRole("combobox", { name: "Override a Stage" }),
  ).toBeInViewport();
  await expect(sheet.getByRole("button", { name: "Delete Workspace" })).toBeInViewport({
    ratio: 1,
  });
  // No Stage's Selects are drawn until it has an Override.
  await expect(sheet.getByRole("combobox", { name: "Model" })).toHaveCount(0);
});

test("picking Build adds its row; sonnet saves an Override; the Pipeline's value takes it off and the row goes", async ({
  page,
}) => {
  const id = await workspaceId();
  const build = await stage("Build");
  const pipeline = build.launch.model;
  const other = pipeline === "sonnet" ? "haiku" : "sonnet";
  await page.goto(`${h.base}/w/${id}/settings`);
  const sheet = sheetOf(page);

  await sheet.getByRole("combobox", { name: "Override a Stage" }).click();
  await page.getByRole("option", { name: /^Build\b/ }).click();
  const row = rowOf(sheet, "Build");
  await expect(row).toBeVisible();
  const model = row.getByRole("combobox", { name: "Model" });
  // Its Selects start at the Pipeline's values, and nothing is saved yet.
  await expect(model).toHaveText(`Pipeline (${pipeline})`);
  expect(await overridesOf(id)).toEqual({});
  await expect(sheet.getByText("Every Stage follows the Pipeline.")).toHaveCount(0);

  await model.click();
  await page.getByRole("option", { name: other, exact: true }).click();
  await expect(model).toHaveText(other);
  await expect.poll(() => overridesOf(id)).toEqual({ [build.id]: { model: other } });

  // Build is no longer offered, since it has its row.
  await sheet.getByRole("combobox", { name: "Override a Stage" }).click();
  await expect(page.getByRole("option", { name: /^Grill\b/ })).toBeVisible();
  await expect(page.getByRole("option", { name: /^Build\b/ })).toHaveCount(0);
  // Keys go to the list once its filter has focus. WebKit moves focus there a frame after
  // the list draws, and an Escape pressed on the trigger before then was lost (issue 538).
  await expect(page.getByRole("combobox", { name: "Filter Stages" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeVisible();

  await model.click();
  await page.getByRole("option", { name: `Pipeline (${pipeline})` }).click();
  await expect.poll(() => overridesOf(id)).toEqual({});
  await expect(row).toHaveCount(0);
  await expect(sheet.getByText("Every Stage follows the Pipeline.")).toBeVisible();
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("an Override set elsewhere shows as its row, its three Selects stacked one a row", async ({
  page,
}) => {
  const id = await workspaceId();
  const review = await stage("Review");
  await h.api("PUT", `/api/workspaces/${id}/overrides/${review.id}`, { effort: "max" });
  await page.goto(`${h.base}/w/${id}/settings`);
  const row = rowOf(sheetOf(page), "Review");
  await expect(row).toBeVisible();
  const boxes = [];
  for (const name of ["Model", "Effort", "Advisor"]) {
    const box = await row.getByRole("combobox", { name }).boundingBox();
    if (!box) throw new Error(`${name} not drawn`);
    boxes.push(box);
  }
  // One a row on a phone: the same left edge, each below the last.
  const [model, effort, advisor] = boxes;
  expect(effort?.x).toBeCloseTo(model?.x ?? 0, 0);
  expect(advisor?.x).toBeCloseTo(model?.x ?? 0, 0);
  expect(effort?.y ?? 0).toBeGreaterThan((model?.y ?? 0) + (model?.height ?? 0) - 1);
  expect(advisor?.y ?? 0).toBeGreaterThan((effort?.y ?? 0) + (effort?.height ?? 0) - 1);
  await expect(row.getByRole("combobox", { name: "Effort" })).toHaveText("max");
  // The domain word is the Pipeline: no Select reads "Global".
  await expect(row.getByRole("combobox", { name: "Model" })).toHaveText(
    `Pipeline (${review.launch.model})`,
  );
  await expect(sheetOf(page).getByText(/Global/)).toHaveCount(0);
});

test("the sheet's title is the Workspace's name, and renaming it changes the title", async ({
  page,
}) => {
  const id = await workspaceId();
  await page.goto(`${h.base}/w/${id}/settings`);
  const sheet = sheetOf(page);
  await expect(sheet.getByRole("heading", { name: "alpha" })).toBeVisible();
  await expect(sheet).toContainText("Workspace settings");
  const name = sheet.getByRole("textbox", { name: "Name" });
  await name.fill("alpha two");
  await name.press("Enter");
  await expect(sheetOf(page, "alpha two")).toBeVisible();
  await expect(
    sheetOf(page, "alpha two").getByRole("heading", { name: "alpha two" }),
  ).toBeVisible();
});
