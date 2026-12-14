/**
 * Settings (ticket 181): the Stages are a list of rows, each opening that Stage's editor in a
 * sheet with its own address, and every edit there saves on its own: text when the field is
 * left, choices as they change.
 */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { expectCalloutAt } from "./callout.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const WHY = "The database is busy";

const stageList = (page: Page) => page.getByRole("list", { name: "Stages" });

/** A Stage's row in the list: a link named by the Stage, then its policy and model. */
const stageRow = (page: Page, name: string) =>
  stageList(page).getByRole("link", { name: new RegExp(`^${name} `) });

/** The editor sheet of the Stage named `name`. */
const editorOf = (page: Page, name: string) => page.getByRole("dialog", { name });

/** Opens the Stage named `name` from the list, and gives its editor. */
async function openStage(page: Page, name: string) {
  await stageRow(page, name).click();
  const editor = editorOf(page, name);
  await expect(editor).toBeVisible();
  return editor;
}

async function stageNamed(name: string) {
  const stage = (await h.state()).stages.find((s) => s.name === name);
  if (!stage) throw new Error(`No Stage named ${name}`);
  return stage;
}

test("Home's Settings opens Settings, with the Stages as rows that say their policy and model", async ({
  page,
}) => {
  await page.goto(h.base);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page).toHaveURL(`${h.base}/settings?tab=pipeline`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings");

  const { stages } = await h.state();
  await expect(stageList(page).getByRole("link")).toHaveCount(stages.length);
  const grill = await stageNamed("Grill");
  await expect(stageRow(page, "Grill")).toContainText("Continue");
  await expect(stageRow(page, "Grill")).toContainText(`Model: ${grill.launch.model}`);
  // Each row is a thumb-sized target (design language 1.4).
  const box = await stageRow(page, "Grill").boundingBox();
  expect(tapLength(box?.height)).toBeGreaterThanOrEqual(TAP_TARGET);

  // Sections are grouped by heading and space, not Cards (principle 25, design language 2.4).
  for (const section of ["Stages", "Flows"]) {
    await expect(page.getByRole("region", { name: section })).toBeAttached();
  }
  await expect(page.locator("main [data-slot=card]")).toHaveCount(0);
  await page.getByRole("tab", { name: "k-factory" }).click();
  for (const section of ["Appearance", "Version", "Plan usage", "Design"]) {
    await expect(page.getByRole("region", { name: section })).toBeAttached();
  }
  await expect(page.locator("main [data-slot=card]")).toHaveCount(0);
});

test("a Stage's Prompt saves when the field is left, with no Save button, and the editor has an address", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings`);
  const editor = await openStage(page, "Grill");
  const grill = await stageNamed("Grill");
  await expect(page).toHaveURL(`${h.base}/settings/stages/${grill.id}`);
  // Opening reads first: focus goes to the sheet, so a phone's keyboard stays down.
  await expect(editor).toBeFocused();

  const prompt = editor.getByRole("textbox", { name: "Prompt", exact: true });
  await prompt.fill("Grill {{title}} hard");
  await prompt.blur();
  await eventually(async () => {
    expect((await stageNamed("Grill")).prompt).toBe("Grill {{title}} hard");
  });
  await expect(page.getByRole("button", { name: /^Save/ })).toHaveCount(0);

  await page.reload();
  await expect(editorOf(page, "Grill")).toBeVisible();
  await expect(
    editorOf(page, "Grill").getByRole("textbox", { name: "Prompt", exact: true }),
  ).toHaveValue("Grill {{title}} hard");
});

test("Back closes the Stage's editor, and Close leaves nothing behind in history", async ({
  page,
}) => {
  await page.goto(h.base);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await openStage(page, "Spec");

  await page.goBack();
  await expect(editorOf(page, "Spec")).toBeHidden();
  await expect(page).toHaveURL(`${h.base}/settings?tab=pipeline`);
  await expect(stageList(page)).toBeVisible();

  const editor = await openStage(page, "Spec");
  await editor.getByRole("button", { name: "Close", exact: true }).click();
  await expect(editor).toBeHidden();
  await expect(page).toHaveURL(`${h.base}/settings?tab=pipeline`);
  // Closing went back rather than forward, so the step before Settings is Home.
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/`);
});

test("the Session policy is a RadioGroup, each option with its line, saved as it changes", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings`);
  const editor = await openStage(page, "Grill");
  const policy = editor.getByRole("radiogroup", { name: "Session policy" });
  await expect(policy.getByRole("radio")).toHaveCount(2);
  const fresh = policy.getByRole("radio", { name: "Fresh" });
  const carryOn = policy.getByRole("radio", { name: "Continue" });
  await expect(carryOn).toBeChecked();
  await expect(fresh).toHaveAccessibleDescription(/new Claude conversation/);
  await expect(carryOn).toHaveAccessibleDescription(/last conversation/);

  await fresh.click();
  await expect(fresh).toBeChecked();
  await eventually(async () => {
    expect((await stageNamed("Grill")).policy).toBe("fresh");
  });
  // Only a Continue Stage has a Return Prompt (issue 101).
  await expect(editor.getByLabel("Return Prompt")).toHaveCount(0);
  await page.goBack();
  await expect(stageRow(page, "Grill")).toContainText("Fresh");
});

test("a Stage's name saves on Enter and its model on change, and its row follows", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings`);
  const editor = await openStage(page, "Retro");
  const name = editor.getByRole("textbox", { name: "Name", exact: true });
  await name.fill("Look back");
  await name.press("Enter");
  await expect(editorOf(page, "Look back")).toBeVisible();

  await editorOf(page, "Look back").getByRole("combobox", { name: "Model" }).click();
  await page.getByRole("option", { name: "haiku" }).click();
  await eventually(async () => {
    expect((await stageNamed("Look back")).launch.model).toBe("haiku");
  });
  await page.goBack();
  await expect(stageRow(page, "Look back")).toContainText("Model: haiku");
});

test("a Continue Stage's Return Prompt saves on its own; a Fresh Stage has none (#101)", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings`);
  const prototype = await openStage(page, "Prototype");
  await expect(prototype.getByLabel("Return Prompt")).toHaveCount(0);
  await prototype.getByRole("radio", { name: "Continue" }).click();
  await expect(prototype.getByLabel("Return Prompt")).toHaveValue("");
  await page.goBack();

  const grill = await openStage(page, "Grill");
  const returnPrompt = grill.getByLabel("Return Prompt");
  await expect(returnPrompt).toHaveValue(/^\/grill-with-docs\n\nWe're back on this Idea/);
  await returnPrompt.fill("Back again: read {{issue}}");
  await returnPrompt.blur();
  await eventually(async () => {
    expect((await stageNamed("Grill")).returnPrompt).toBe("Back again: read {{issue}}");
  });
  await page.reload();
  await expect(editorOf(page, "Grill").getByLabel("Return Prompt")).toHaveValue(
    "Back again: read {{issue}}",
  );
});

test("a failed save keeps what was typed and says why at the field", async ({ page }) => {
  await page.route(/\/api\/stages\/[^/]+$/, (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ status: 500, json: { error: WHY } })
      : route.fallback(),
  );
  await page.goto(`${h.base}/settings`);
  const editor = await openStage(page, "Spec");
  const prompt = editor.getByRole("textbox", { name: "Prompt", exact: true });
  await prompt.fill("Write the spec, then stop");
  await prompt.blur();
  await expectCalloutAt(page, prompt, WHY);
  await expect(prompt).toHaveValue("Write the spec, then stop");
});

test("Settings adds a Stage; its editor moves it up and down and removes it after asking", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings`);
  const rows = stageList(page).getByRole("link");
  const before = await h.state();
  const count = before.stages.length;
  await expect(rows).toHaveCount(count);

  await page.getByLabel("New Stage").fill("Deploy");
  await page.getByRole("button", { name: "Add Stage" }).click();
  await expect(rows).toHaveCount(count + 1);
  await expect(rows.last()).toHaveAccessibleName(/^Deploy /);

  const editor = await openStage(page, "Deploy");
  await expect(editor).toContainText(`Stage ${count + 1} of ${count + 1}`);
  await expect(editor.getByRole("button", { name: "Move down" })).toBeDisabled();
  await editor.getByRole("button", { name: "Move up" }).click();
  await expect(editor).toContainText(`Stage ${count} of ${count + 1}`);
  await eventually(async () => {
    expect((await h.state()).stages.at(-2)?.name).toBe("Deploy");
  });
  await editor.getByRole("button", { name: "Move down" }).click();
  await expect(editor).toContainText(`Stage ${count + 1} of ${count + 1}`);
  for (const name of ["Move up", "Move down", "Remove Stage"]) {
    const box = await editor.getByRole("button", { name }).boundingBox();
    expect(tapLength(box?.height)).toBeGreaterThanOrEqual(TAP_TARGET);
  }

  await editor.getByRole("button", { name: "Remove Stage" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Remove Stage" })
    .click();
  await expect(editor).toBeHidden();
  await expect(page).toHaveURL(`${h.base}/settings?tab=pipeline`);
  await expect(rows).toHaveCount(count);
});

test("removing a Stage that holds an Idea says which Idea", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    { title: "Dark mode" },
  );
  const grill = await stageNamed("Grill");
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: grill.id });

  await page.goto(`${h.base}/settings`);
  const editor = await openStage(page, "Grill");
  await editor.getByRole("button", { name: "Remove Stage" }).click();
  // The dialog stays open until the request lands, and says why at its confirm (3.4, 3.10).
  const confirm = page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Remove Stage" });
  await confirm.click();
  await expectCalloutAt(page, confirm, "Dark mode (alpha)");
  await expect(page.getByRole("alertdialog")).toBeVisible();
});

test("a failed move of a Stage says why at the button used", async ({ page }) => {
  await page.route(/\/api\/stages\/order$/, (route) =>
    route.fulfill({ status: 500, json: { error: WHY } }),
  );
  await page.goto(`${h.base}/settings`);
  const editor = await openStage(page, "Grill");
  const down = editor.getByRole("button", { name: "Move down" });
  await down.click();
  await expectCalloutAt(page, down, WHY);
});
