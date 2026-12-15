import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { pickFolder } from "./folders.ts";
import { hostNotice } from "./host.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";

/**
 * Ticket 215 (design language §3.3): while the Host can't be reached, each action that needs it
 * is off and says so beside itself, "Waits for the Host", rather than failing one by one with a
 * Callout. Nothing shifts as they go off, and they come back once the Host does.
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
});

test.afterEach(async () => {
  await h.close();
});

const WAITS = "Waits for the Host";

/** Loses the Host and waits for its notice; answers how to bring it back. */
async function loseTheHost(page: Page): Promise<() => Promise<void>> {
  const start = await h.down();
  await expect(hostNotice(page)).toBeVisible();
  return async () => {
    await start();
    await expect(hostNotice(page)).toBeHidden({ timeout: 10_000 });
  };
}

/** An action that is off and says it waits for the Host, in words the Owner sees beside it. */
async function expectWaiting(control: Locator, line: Locator) {
  await expect(control).toBeDisabled();
  await expect(control).toHaveAccessibleDescription(/waits for the Host/i);
  await expect(line).toBeVisible();
  // Shown in full once it has faded in; an opacity of 0 still counts as visible.
  await expect(line).toHaveCSS("opacity", "1");
}

test("the board's Add is off while the Host is lost, and adds once it's back", async ({
  page,
}) => {
  await page.goto(`${h.base}/w/${workspaceId}`);
  const field = page.getByLabel("New Idea");
  const add = page.getByRole("button", { name: "Add Idea" });
  await field.fill("Faster sync");
  await expect(add).toBeEnabled();

  let back = async () => {};
  const goingOff = await shiftDuring(page, async () => {
    back = await loseTheHost(page);
  });
  expect(goingOff).toBeLessThan(0.001);
  // The field says why beside the Add button, and what was typed stays.
  const form = page.locator("form").filter({ has: field });
  await expectWaiting(add, form.getByText(WAITS));
  await expect(field).toHaveValue("Faster sync");
  await field.press("Enter");
  await expect(field).toHaveValue("Faster sync");

  const comingBack = await shiftDuring(page, back);
  expect(comingBack).toBeLessThan(0.001);
  await expect(add).toBeEnabled();
  await expect(add).not.toHaveAccessibleDescription(WAITS);
  await expect(form.getByText(WAITS)).toHaveCount(0);
  await add.click();
  await expect(
    page.getByRole("button", { name: "Faster sync", exact: true }),
  ).toBeVisible();
  await expect(field).toHaveValue("");
});

test("a Route in the Idea's sheet is off while the Host is lost, and Moves once it's back", async ({
  page,
}) => {
  await h.api("POST", `/api/workspaces/${workspaceId}/ideas`, { title: "Dark mode" });
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog");
  const route = sheet.getByRole("button", { name: "Start Grill" });
  await expect(route).toBeEnabled();

  let back = async () => {};
  const goingOff = await shiftDuring(page, async () => {
    back = await loseTheHost(page);
  });
  expect(goingOff).toBeLessThan(0.001);
  // Its line sits in the Route's own box, beside its name.
  await expectWaiting(route, route.getByText(WAITS));
  await expect(route).toContainText("Start Grill");
  // So does Move to, which Moves too.
  await expect(
    sheet.getByRole("combobox", { name: "Move to: moves the Idea" }),
  ).toBeDisabled();
  // Going off moves only opacity and transform (design language 1.6, rule 1).
  expect(outsideTheRule(await recorded(page))).toEqual([]);

  await back();
  await expect(route).toBeEnabled();
  await expect(route).not.toHaveAccessibleDescription(WAITS);
  await expect(route.getByText(WAITS)).toHaveCount(0);
  await route.click();
  await expect(page).toHaveURL(/\/s\//);
});

test("the sheet's Start Session and the board's chips wait for the Host too", async ({
  page,
}) => {
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${workspaceId}/ideas`,
    { title: "Dark mode" },
  );
  await page.goto(`${h.base}/w/${workspaceId}`);
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await expect(chip).toBeVisible();
  const back = await loseTheHost(page);
  // A chip can't be dragged into a Move, and says why.
  await expect(chip).toHaveAccessibleDescription(new RegExp(WAITS));
  await back();
  await expect(chip).not.toHaveAccessibleDescription(new RegExp(WAITS));
  await chip.click();
  const sheet = page.getByRole("dialog");

  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: await stageId("Grill") });
  // The Move opened a Session, so the sheet offers to type into it or start another, folded
  // away (ticket 257); the fold is the Device's, so it opens while the Host is lost too.
  await sheet.getByRole("button", { name: "Open a Session at Grill…" }).click();
  const start = sheet.getByRole("button", { name: /Start Session|Type into Session/ });
  await expect(start).toBeEnabled();
  await loseTheHost(page);
  await expectWaiting(start, start.getByText(WAITS));
  // Deleting the Idea waits too: its confirmation can't be opened.
  const remove = sheet.getByRole("button", { name: "Delete Idea" });
  await expectWaiting(remove, remove.getByText(WAITS));
});

test("Send under the Reading view waits for the Host, and keeps the message", async ({
  page,
}) => {
  await page.goto(`${h.base}/w/${workspaceId}`);
  await h.api("POST", `/api/workspaces/${workspaceId}/ideas`, { title: "Dark mode" });
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Start Grill" }).click();
  await expect(page).toHaveURL(/\/s\//);
  await page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" })
    .click();
  const compose = page.getByRole("form", { name: "Compose field" });
  await compose.getByRole("textbox", { name: "Message" }).fill("hello");
  const send = compose.getByRole("button", { name: "Send" });
  await expect(send).toBeEnabled();

  const goingOff = await shiftDuring(page, async () => {
    await loseTheHost(page);
  });
  expect(goingOff).toBeLessThan(0.001);
  await expectWaiting(send, compose.getByText("Sending waits for the Host."));
  await expect(compose.getByRole("textbox", { name: "Message" })).toHaveValue("hello");
});

test("creating a Workspace waits for the Host", async ({ page }) => {
  mkdirSync(join(h.root, "projects", "beta"));
  await page.goto(`${h.base}/`);
  await page.getByRole("button", { name: "New Workspace", exact: true }).click();
  const dialog = page.getByRole("dialog");
  // The picker opens beside the newest Workspace (ticket 7); the folder shown is the one picked.
  await pickFolder(dialog, "beta");
  const create = dialog.getByRole("button", { name: "Create Workspace" });
  await expect(create).toBeEnabled();
  await loseTheHost(page);
  await expectWaiting(create, create.getByText(WAITS));
});

/** A Stage's id, by its name. */
async function stageId(name: string): Promise<string> {
  const state = await h.api<{ stages: { id: string; name: string }[] }>(
    "GET",
    "/api/state",
  );
  const stage = state.body.stages.find((each) => each.name === name);
  if (!stage) throw new Error(`No ${name} Stage`);
  return stage.id;
}

test("a Stage's editor waits for the Host: its Place, Remove, its choices and its Routes' moves", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings`);
  await page
    .getByRole("list", { name: "Stages" })
    .getByRole("link", { name: /^Spec / })
    .click();
  const editor = page.getByRole("dialog", { name: "Spec" });
  await expect(editor).toBeVisible();
  const place = editor.getByRole("combobox", { name: "Place in the Pipeline" });
  const remove = editor.getByRole("button", { name: "Remove Stage" });
  const fresh = editor.getByRole("radio", { name: "Fresh" });
  const model = editor.getByRole("combobox", { name: "Model" });
  for (const control of [place, remove, fresh, model])
    await expect(control).toBeEnabled();

  // A confirmation already open waits too.
  await remove.click();
  const confirm = page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Remove Stage" });
  let back = async () => {};
  const goingOff = await shiftDuring(page, async () => {
    back = await loseTheHost(page);
  });
  expect(goingOff).toBeLessThan(0.001);
  await expectWaiting(confirm, confirm.getByText(WAITS));
  await page.getByRole("alertdialog").getByRole("button", { name: "Keep it" }).click();

  // The Place and Remove say it in their own box.
  for (const control of [place, remove])
    await expectWaiting(control, control.getByText(WAITS));
  // A Route's More still opens, its moves and Remove off and described by the Routes' line.
  await editor
    .getByRole("list", { name: "Spec Routes" })
    .getByRole("listitem")
    .nth(1)
    .getByRole("button", { name: /^More for Route / })
    .click();
  for (const name of ["Move up", "Move down", "Remove Route"]) {
    const item = page.getByRole("menu").getByRole("menuitem", { name });
    await expect(item).toBeDisabled();
    await expect(item).toHaveAccessibleDescription(/waits for the Host/i);
  }
  await page.keyboard.press("Escape");
  // The Session policy says it at the end of its legend's row, and neither option can be chosen.
  const policy = editor.getByRole("group", { name: "Session policy" });
  await expectWaiting(fresh, policy.getByText(WAITS));
  // A Launch option is too narrow for the words: its chevron becomes the Host notice's icon.
  await expect(model).toBeDisabled();
  await expect(model).toHaveAccessibleDescription(/waits for the Host/i);
  expect(outsideTheRule(await recorded(page))).toEqual([]);

  const comingBack = await shiftDuring(page, back);
  expect(comingBack).toBeLessThan(0.001);
  for (const control of [place, remove, fresh, model]) {
    await expect(control).toBeEnabled();
    await expect(control).not.toHaveAccessibleDescription(/waits for the Host/i);
  }
  await expect(editor.getByText(WAITS)).toHaveCount(0);
  await fresh.click();
  await expect.poll(async () => (await stageNamed("Spec")).policy).toBe("fresh");
});

test("a Stage's Prompt left while the Host is lost waits, keeps the text, and saves once it's back", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings`);
  await page
    .getByRole("list", { name: "Stages" })
    .getByRole("link", { name: /^Spec / })
    .click();
  const editor = page.getByRole("dialog", { name: "Spec" });
  const prompt = editor.getByRole("textbox", { name: "Prompt", exact: true });
  await expect(prompt).toBeVisible();

  const back = await loseTheHost(page);
  // Typing is the Device's own, so the field stays live; it says its save waits.
  await expect(prompt).toBeEditable();
  await expect(prompt).toHaveAccessibleDescription(/waits for the Host/i);
  // The line sits at the end of the field's label row, so the text under it keeps its room.
  const line = editor.getByText(WAITS).first();
  await expect(line).toBeVisible();
  await expect(line).toHaveCSS("opacity", "1");
  await prompt.fill("Write the spec for {{title}}.");
  await prompt.blur();
  // Nothing was sent, so nothing failed.
  await expect(page.locator("[data-callout]")).toHaveCount(0);
  await expect(prompt).toHaveValue("Write the spec for {{title}}.");

  await back();
  await expect
    .poll(async () => (await stageNamed("Spec")).prompt)
    .toBe("Write the spec for {{title}}.");
  await expect(prompt).not.toHaveAccessibleDescription(/waits for the Host/i);
  await expect(prompt).toHaveValue("Write the spec for {{title}}.");
});

/** A Stage, by its name, as the Host has it. */
async function stageNamed(name: string) {
  const state = await h.api<{
    stages: { id: string; name: string; policy: string; prompt: string }[];
  }>("GET", "/api/state");
  const stage = state.body.stages.find((each) => each.name === name);
  if (!stage) throw new Error(`No ${name} Stage`);
  return stage;
}

/** An Idea, by its id, as the Host has it. */
async function ideaOnHost(id: string) {
  const state = await h.api<{
    ideas: { id: string; title: string; notes: string }[];
  }>("GET", "/api/state");
  const idea = state.body.ideas.find((each) => each.id === id);
  if (!idea) throw new Error(`No Idea ${id}`);
  return idea;
}

test("an Idea's title left while the Host is lost waits, keeps the text, and saves once it's back", async ({
  page,
}) => {
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${workspaceId}/ideas`,
    { title: "Dark mode" },
  );
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog");
  const title = sheet.getByRole("textbox", { name: "Title" });
  await expect(title).toBeVisible();

  let back = async () => {};
  const goingOff = await shiftDuring(page, async () => {
    back = await loseTheHost(page);
  });
  expect(goingOff).toBeLessThan(0.001);
  // Typing is the Device's own, so the field stays live; it says its save waits.
  await expect(title).toBeEditable();
  await expect(title).toHaveAccessibleDescription(/waits for the Host/i);
  await title.fill("Dark mode, everywhere");
  await title.blur();
  // Nothing was sent, so nothing failed.
  await expect(page.locator("[data-callout]")).toHaveCount(0);
  await expect(title).toHaveValue("Dark mode, everywhere");

  await back();
  await expect
    .poll(async () => (await ideaOnHost(idea.body.id)).title)
    .toBe("Dark mode, everywhere");
  await expect(title).not.toHaveAccessibleDescription(/waits for the Host/i);
  await expect(title).toHaveValue("Dark mode, everywhere");
});

test("an edit held while the Host is lost outlives the sheet and the page, and saves once it's back", async ({
  page,
  context,
}) => {
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${workspaceId}/ideas`,
    { title: "Dark mode" },
  );
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog");
  const notes = sheet.getByRole("textbox", { name: "Notes" });
  await expect(notes).toBeVisible();

  const start = await h.down();
  await expect(hostNotice(page)).toBeVisible();
  await notes.fill("Follow the Device's Appearance");
  await notes.blur();
  // Closing the sheet keeps it: it is the Device's, not the field's.
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  // The page goes while the Host is still lost, as a phone drops a tab it isn't showing.
  await page.close();
  await start();
  // The Device kept it, and the next page to load saves it.
  const again = await context.newPage();
  await again.goto(`${h.base}/`);
  await expect
    .poll(async () => (await ideaOnHost(idea.body.id)).notes)
    .toBe("Follow the Device's Appearance");
});

test("a Workspace's name waits for the Host, and its Overrides are off", async ({
  page,
}) => {
  const stages = await h.api<{ stages: { id: string }[] }>("GET", "/api/state");
  await h.api(
    "PUT",
    `/api/workspaces/${workspaceId}/overrides/${stages.body.stages[0]?.id}`,
    {
      model: "haiku",
    },
  );
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Workspace settings" }).click();
  const sheet = page.getByRole("dialog").filter({ hasText: "Workspace settings" });
  const name = sheet.getByRole("textbox", { name: "Name" });
  await expect(name).toBeVisible();
  const model = sheet.getByRole("combobox", { name: "Model" }).first();
  const overrideAStage = sheet.getByRole("combobox", { name: "Override a Stage" });
  await expect(model).toBeEnabled();
  await expect(overrideAStage).toBeEnabled();

  const back = await loseTheHost(page);
  await expect(name).toBeEditable();
  await expect(name).toHaveAccessibleDescription(/waits for the Host/i);
  // An Override is a choice saved as it is made: off, as a Stage's Launch options are.
  await expect(model).toBeDisabled();
  await expect(overrideAStage).toBeDisabled();
  await expect(model).toHaveAccessibleDescription(/waits for the Host/i);
  await name.fill("alpha two");
  await name.press("Enter");
  await expect(page.locator("[data-callout]")).toHaveCount(0);

  await back();
  await expect(model).toBeEnabled();
  await expect
    .poll(async () => {
      const state = await h.api<{ workspaces: { id: string; name: string }[] }>(
        "GET",
        "/api/state",
      );
      return state.body.workspaces.find((w) => w.id === workspaceId)?.name;
    })
    .toBe("alpha two");
});

test("a Route's name waits for the Host, said at its Routes row", async ({ page }) => {
  await page.goto(`${h.base}/settings`);
  await page
    .getByRole("list", { name: "Stages" })
    .getByRole("link", { name: /^Review / })
    .click();
  const editor = page.getByRole("dialog", { name: "Review" });
  const name = editor
    .getByRole("list", { name: "Review Routes" })
    .getByRole("textbox", { name: "Route name" })
    .first();
  await expect(name).toBeVisible();

  const back = await loseTheHost(page);
  await expect(name).toBeEditable();
  await expect(name).toHaveAccessibleDescription(/waits for the Host/i);
  const routes = editor.getByRole("group", { name: "Routes" });
  await expect(routes.getByText(WAITS).first()).toBeVisible();
  await name.fill("Merged and shipped");
  await name.blur();
  await expect(page.locator("[data-callout]")).toHaveCount(0);

  await back();
  await expect
    .poll(
      async () =>
        (await stageNamed("Review")) as unknown as { routes: { name: string }[] },
    )
    .toMatchObject({
      routes: expect.arrayContaining([
        expect.objectContaining({ name: "Merged and shipped" }),
      ]),
    });
});
