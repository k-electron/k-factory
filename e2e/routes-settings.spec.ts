/** Settings edits each Stage's Routes (#64), and an Idea offers what Settings shows. */
import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A Workspace with "Dark mode" at `stageName`. */
async function workspaceWithIdeaAt(stageName: string) {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title: "Dark mode",
    },
  );
  const stage = (await h.state()).stages.find((s) => s.name === stageName);
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: stage?.id });
  return ws.body.id;
}

/** The Routes in a Stage's editor in Settings, one list item each. */
function routesOf(page: Page, stageName: string) {
  return page.getByRole("list", { name: `${stageName} Routes` }).getByRole("listitem");
}

/** Opens Settings, then the editor of the Stage named `stageName` (ticket 181). */
async function editStage(page: Page, stageName: string) {
  await page.goto(`${h.base}/settings`);
  await page
    .getByRole("list", { name: "Stages" })
    .getByRole("link", { name: new RegExp(`^${stageName} `) })
    .click();
  const editor = page.getByRole("dialog", { name: stageName });
  await expect(editor).toBeVisible();
  return editor;
}

/**
 * Takes `action` from the More of a Route row (ticket 264): Move up, Move down or Remove Route.
 * `label` is the Route's name, or the Stage it goes to when it has none.
 */
async function fromMore(page: Page, row: Locator, label: string, action: string) {
  await row.getByRole("button", { name: `More for Route ${label}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

/** The Route buttons an Idea at `stageName` offers in its sheet. */
async function offersAt(page: Page, wsId: string, stageName: string) {
  await page.goto(`${h.base}/w/${wsId}`);
  await page
    .getByRole("region", { name: stageName })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  return page
    .getByRole("dialog")
    .getByRole("group", { name: "Routes" })
    .getByRole("button");
}

/** The fork's options an Idea at `stageName` offers in its sheet, its choice cards (#896). */
async function optionsAt(page: Page, wsId: string, stageName: string) {
  await offersAt(page, wsId, stageName);
  return page
    .getByRole("dialog")
    .getByRole("radiogroup", { name: "Pick the next step" })
    .getByRole("radio");
}

/** Expects `options` to be named `names`, in order. */
async function expectNames(options: Locator, names: string[]) {
  await expect(options).toHaveCount(names.length);
  for (const [index, name] of names.entries())
    await expect(options.nth(index)).toHaveAccessibleName(name);
}

/** The Routes past the first two, which lead the open sheet's Move to (ticket 254). */
async function listedRoutes(page: Page) {
  await page
    .getByRole("dialog")
    .getByRole("combobox", { name: "Move to: moves the Idea" })
    .click();
  return page.getByRole("group", { name: /^Routes from/ }).getByRole("option");
}

test("removing a Route in Settings takes it off the Idea, and adding it back brings it back", async ({
  page,
}) => {
  const wsId = await workspaceWithIdeaAt("Spec");
  await editStage(page, "Spec");
  await expect(routesOf(page, "Spec")).toHaveCount(2);
  await fromMore(
    page,
    routesOf(page, "Spec").nth(1),
    "Needs more grilling",
    "Remove Route",
  );
  await expect(routesOf(page, "Spec")).toHaveCount(1);
  await expect(await offersAt(page, wsId, "Spec")).toHaveText(["Move to Tickets"]);

  const spec = await editStage(page, "Spec");
  await spec.getByRole("combobox", { name: "New Route goes to" }).click();
  await page.getByRole("option", { name: "Grill" }).click();
  await spec.getByRole("textbox", { name: "New Route name" }).fill("Needs more grilling");
  await spec.getByRole("button", { name: "Add Route" }).click();
  await expect(routesOf(page, "Spec")).toHaveCount(2);
  await expect(await offersAt(page, wsId, "Spec")).toHaveText([
    "Move to Tickets",
    "Needs more grilling → Grill",
  ]);
});

test("Settings renames a Route, changes where it goes, and reorders it", async ({
  page,
}) => {
  const wsId = await workspaceWithIdeaAt("Triage");
  await editStage(page, "Triage");
  const changes = routesOf(page, "Triage").nth(1);
  const name = changes.getByRole("textbox", { name: "Route name" });
  await name.fill("Needs work");
  await name.blur();
  await changes.getByRole("combobox", { name: "Goes to" }).click();
  await page.getByRole("option", { name: "Spec" }).click();
  await fromMore(page, changes, "Needs work", "Move up");
  await expect(
    routesOf(page, "Triage").nth(0).getByRole("textbox", { name: "Route name" }),
  ).toHaveValue("Needs work");
  // Ready for a human became Needs work. Triage forks, so each Route is a choice card (#896).
  await expectNames(await optionsAt(page, wsId, "Triage"), [
    "Needs work → Spec",
    "Ready for an agent → Implement",
    "Won't fix → Done",
  ]);
});

test("a Route to Done with no name offers Finish", async ({ page }) => {
  const wsId = await workspaceWithIdeaAt("Grill");
  const grill = await editStage(page, "Grill");
  await grill.getByRole("combobox", { name: "New Route goes to" }).click();
  await page.getByRole("option", { name: "Done" }).click();
  await grill.getByRole("button", { name: "Add Route" }).click();
  await expect(routesOf(page, "Grill")).toHaveCount(5);
  // Grill forks five ways now, each a choice card, so none leads Move to (#896).
  await expectNames(await optionsAt(page, wsId, "Grill"), [
    "Move to Spec",
    "Needs a prototype → Prototype",
    "Too big: chart a map → Chart",
    "Small: build it now → Implement",
    "Finish",
  ]);
  await expect(await listedRoutes(page)).toHaveCount(0);
});

test("changing a Route keeps a Prompt being typed, and saves it", async ({ page }) => {
  const spec = await editStage(page, "Spec");
  const prompt = spec.getByRole("textbox", { name: "Prompt", exact: true });
  await prompt.fill("Half-typed prompt");
  await fromMore(
    page,
    routesOf(page, "Spec").nth(1),
    "Needs more grilling",
    "Remove Route",
  );
  await expect(routesOf(page, "Spec")).toHaveCount(1);
  await expect(prompt).toHaveValue("Half-typed prompt");
  await eventually(async () => {
    const saved = (await h.state()).stages.find((s) => s.name === "Spec");
    expect(saved?.prompt).toBe("Half-typed prompt");
  });
});

test("a Route row shows its handle, name, reason, target and one More, which offers its suggestion, moves and Remove Route", async ({
  page,
}) => {
  const editor = await editStage(page, "Triage");
  const rows = routesOf(page, "Triage");
  const first = rows.nth(0);
  // Its handle, its name, its reason, where it goes, and one More: no other button on the row.
  await expect(first.getByRole("textbox", { name: "Route name" })).toBeVisible();
  await expect(first.getByRole("textbox", { name: "Route reason" })).toBeVisible();
  await expect(first.getByRole("combobox", { name: "Goes to" })).toBeVisible();
  await expect(first.getByRole("button", { name: /^Drag Route / })).toBeVisible();
  await expect(first.getByRole("button")).toHaveCount(2);
  const label =
    (await first.getByRole("textbox", { name: "Route name" }).inputValue()) ||
    "Move to Implement";
  await first.getByRole("button", { name: `More for Route ${label}` }).click();
  const menu = page.getByRole("menu");
  // Triage forks, so its first Route can be suggested (ticket 897).
  await expect(menu.getByRole("menuitem")).toHaveText([
    "Suggest this Route",
    "Move up",
    "Move down",
    "Remove Route",
  ]);
  // The first Route can't go up; it can go down.
  await expect(menu.getByRole("menuitem", { name: "Move up" })).toBeDisabled();
  await expect(menu.getByRole("menuitem", { name: "Move down" })).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(editor).toBeVisible();
});

test("a Route's target is a Combobox: typing imp narrows it to Implement, and picking it saves", async ({
  page,
}) => {
  const diagnose = await editStage(page, "Diagnose");
  const fixed = routesOf(page, "Diagnose").nth(0);
  await fixed.getByRole("combobox", { name: "Goes to" }).click();
  const filter = page.getByRole("combobox", { name: "Filter" });
  await expect(filter).toBeFocused();
  await filter.fill("imp");
  await expect(page.getByRole("option")).toHaveText(["Implement"]);
  await page.getByRole("option", { name: "Implement" }).click();
  await eventually(async () => {
    const { stages } = await h.state();
    const implement = stages.find((s) => s.name === "Implement");
    const route = stages
      .find((s) => s.name === "Diagnose")
      ?.routes.find((each) => each.name === "Fixed");
    expect(route?.toStageId).toBe(implement?.id);
  });

  // New Route's target is one too, opening on nothing picked. The first list's Filter goes
  // with its list first, so the words go into the new one's.
  await expect(filter).toHaveCount(0);
  await diagnose.getByRole("combobox", { name: "New Route goes to" }).click();
  await expect(filter).toBeFocused();
  await filter.fill("don");
  await expect(page.getByRole("option")).toHaveText(["Done"]);
});
