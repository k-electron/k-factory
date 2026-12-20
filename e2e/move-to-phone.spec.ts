/**
 * Ticket 254 (Storyboard 6, step 2): an Idea's sheet moves it to any place from one list, Move
 * to, grouped by its Flow so a switch of Flow is never a surprise. The Stage's first two Routes
 * stay Buttons, or at a fork up to five choice cards (#896); the rest lead the list. Each item says what picking it does, and picking is the
 * Move. A queued Idea's Move to sits under its fields, as starting is its job. Phone first.
 */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openIdeaSheet, seedIdea } from "./sheet.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Opens the sheet of "Dark mode", at `stageName` or in the Idea queue. */
async function openIdea(page: Page, stageName?: string) {
  const { workspaceId } = await seedIdea(h, { at: stageName });
  return openIdeaSheet(page, h, workspaceId, "Dark mode");
}

/**
 * Opens "Dark mode" at Spec with a third Route, "Back to the map" to Chart, which leads Move to:
 * Spec's first two Routes are Buttons.
 */
async function openSpecWithThreeRoutes(page: Page) {
  const { workspaceId } = await seedIdea(h, { at: "Spec" });
  const { stages } = await h.state();
  const id = (name: string) => stages.find((each) => each.name === name)?.id;
  await h.api("POST", `/api/stages/${id("Spec")}/routes`, {
    name: "Back to the map",
    to: id("Chart"),
  });
  return openIdeaSheet(page, h, workspaceId, "Dark mode");
}

const moveTo = (page: Page) =>
  page.getByRole("dialog").getByRole("combobox", { name: "Move to: moves the Idea" });
const list = (page: Page) =>
  page.getByRole("dialog", { name: "Places to move the Idea to" });

test("Move to is labelled, says what it does, and opens on the Idea's place", async ({
  page,
}) => {
  const sheet = await openIdea(page, "Grill");
  await expect(sheet.getByText("Move to", { exact: true })).toBeVisible();
  await expect(moveTo(page)).toHaveText(/^Grill/);
  await expect(moveTo(page)).toHaveAccessibleDescription(
    "A Stage opens or carries on its Session",
  );
  // Grill forks: its four options stay on the sheet as choice cards (#896).
  await expect(
    sheet.getByRole("radiogroup", { name: "Pick the next step" }).getByRole("radio"),
  ).toHaveCount(4);
});

test("an Idea on Grill sees its Flow's Stops, then the other Flows, then off the Pipeline", async ({
  page,
}) => {
  await openIdea(page, "Grill");
  await moveTo(page).tap();
  const group = (name: string) => list(page).getByRole("group", { name });
  // All four of Grill's options are choice cards on the sheet, so none leads the list (#896).
  await expect(group("Routes from Grill")).toHaveCount(0);
  await expect(group("On Grill").getByRole("option")).toHaveText([
    /^Grill/,
    /^Spec/,
    /^Tickets/,
    /^Build/,
    /^Retro/,
  ]);
  const diagnose = group("Other Flows").getByRole("option", { name: "Diagnose" });
  await expect(diagnose).toHaveAccessibleDescription("Onto Diagnose. Opens a Session");
  await expect(
    list(page).getByRole("option", { name: "Idea queue" }),
  ).toHaveAccessibleDescription("Back off the Pipeline");
  await expect(
    list(page).getByRole("option", { name: "Done" }),
  ).toHaveAccessibleDescription("Finishes the Idea");
  // A tap leaves the filter alone, so the phone's keyboard stays down.
  await expect(list(page).getByRole("combobox", { name: "Filter" })).not.toBeFocused();
});

test("picking a Stage on another Flow moves the Idea onto that Flow, into its Session", async ({
  page,
}) => {
  await openIdea(page, "Grill");
  await moveTo(page).click();
  await list(page).getByRole("option", { name: "Diagnose" }).click();
  await expect(page).toHaveURL(/\/s\//);
  const state = await h.state();
  const diagnose = state.flows.find((flow) => flow.name === "Diagnose");
  expect(state.ideas[0]?.flowId).toBe(diagnose?.id);
  expect(state.stages.find((stage) => stage.id === state.ideas[0]?.stageId)?.name).toBe(
    "Diagnose",
  );
});

test("a Route in the list takes its Route, as its Button would", async ({ page }) => {
  await openSpecWithThreeRoutes(page);
  await moveTo(page).click();
  await list(page)
    .getByRole("group", { name: "Routes from Spec" })
    .getByRole("option", { name: /^Back to the map/ })
    .click();
  await expect(page).toHaveURL(/\/s\//);
  await expect
    .poll(async () => (await h.state()).moves.at(-1)?.routeName)
    .toBe("Back to the map");
});

test("the filter narrows the list to what it names, a Flow included", async ({
  page,
}) => {
  await openIdea(page, "Grill");
  await moveTo(page).click();
  await list(page).getByRole("combobox", { name: "Filter" }).fill("diag");
  await expect(list(page).getByRole("option")).toHaveText([/^Diagnose/]);
});

test("a queued Idea's Move to sits under its fields, after Start", async ({ page }) => {
  const sheet = await openIdea(page);
  const start = sheet.getByRole("button", { name: "Start Grill" });
  const title = sheet.getByLabel("Title");
  await moveTo(page).scrollIntoViewIfNeeded();
  const [startBox, titleBox, moveBox] = await Promise.all([
    start.boundingBox(),
    title.boundingBox(),
    moveTo(page).boundingBox(),
  ]);
  expect(startBox?.y ?? Infinity).toBeLessThan(titleBox?.y ?? 0);
  expect(titleBox?.y ?? Infinity).toBeLessThan(moveBox?.y ?? 0);
  await expect(moveTo(page)).toHaveText(/^Idea queue/);
  await moveTo(page).click();
  // A queued Idea can't be finished.
  await expect(list(page).getByRole("option", { name: "Done" })).toHaveCount(0);
});
