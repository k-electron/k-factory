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
  // So does the Stage picker, which Moves too.
  await expect(sheet.getByLabel("Stage")).toBeDisabled();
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
  // The Move opened a Session, so the sheet offers to type into it or start another.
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
  await page.getByRole("button", { name: "Workspace", exact: true }).click();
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
