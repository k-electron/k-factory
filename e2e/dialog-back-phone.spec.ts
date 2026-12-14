import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { answerFinish, openGrillSession } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 435 (spec #173): a Dialog or AlertDialog opened over a sheet is a step of its own with
 * no address (design language 3.1), so the phone's Back closes it onto the sheet under it, as
 * its Cancel does; its own action leaves no entry behind, so Back afterwards never reopens it.
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const alert = (page: Page) => page.getByRole("alertdialog");

/** Opens "Dark mode"'s sheet with its Grill Session running, and asks Finish's question. */
async function askFinish(page: Page): Promise<string> {
  await openGrillSession(h, page);
  const { workspaces, ideas } = await h.state();
  await page.goto(`${h.base}/w/${workspaces[0]?.id}`);
  await page
    .getByRole("region", { name: "Grill" })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  const sheet = `${h.base}/w/${workspaces[0]?.id}/i/${ideas[0]?.id}`;
  await expect(page).toHaveURL(sheet);
  await untilSheetRests(page);
  await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await page.getByRole("option", { name: "Done" }).click();
  await expect(alert(page)).toContainText("still running");
  return sheet;
}

test("Back closes Finish's question and leaves the Idea's sheet open at its address", async ({
  page,
}) => {
  const sheet = await askFinish(page);

  await page.goBack();

  await expect(alert(page)).toHaveCount(0);
  await expect(page).toHaveURL(sheet);
  await expect(page.getByRole("dialog", { name: "Dark mode" })).toBeVisible();
  expect((await h.state()).ideas[0]?.doneAt).toBeNull();
});

test("after Finish, Back doesn't reopen its question", async ({ page }) => {
  const sheet = await askFinish(page);
  await answerFinish(page, "Finish");
  await expect(alert(page)).toHaveCount(0);
  await expect.poll(async () => (await h.state()).ideas[0]?.doneAt).not.toBeNull();
  // The Finish closes the sheet onto the board (ticket 366).
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).not.toHaveURL(sheet);

  await page.goBack();

  await expect(alert(page)).toHaveCount(0);
});

test("Back closes Delete Workspace's question and leaves Workspace settings open", async ({
  page,
}) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page.getByRole("button", { name: "Workspace settings" }).click();
  const settings = page.getByRole("dialog").filter({ hasText: "Workspace settings" });
  await untilSheetRests(page);
  await settings.getByRole("button", { name: "Delete Workspace" }).click();
  await expect(alert(page)).toBeVisible();

  await page.goBack();

  await expect(alert(page)).toHaveCount(0);
  await expect(page).toHaveURL(`${h.base}/w/${ws.body.id}/settings`);
  await expect(settings).toBeVisible();
  expect((await h.state()).workspaces).toHaveLength(1);
});

test("Back closes Remove Stage's question and leaves the Stage's editor open", async ({
  page,
}) => {
  const grill = (await h.state()).stages.find((s) => s.name === "Grill");
  await page.goto(`${h.base}/settings`);
  await page
    .getByRole("list", { name: "Stages" })
    .getByRole("link", { name: /^Grill / })
    .click();
  const editor = page.getByRole("dialog", { name: "Grill" });
  await untilSheetRests(page);
  await editor.getByRole("button", { name: "Remove Stage" }).click();
  await expect(alert(page)).toBeVisible();

  await page.goBack();

  await expect(alert(page)).toHaveCount(0);
  await expect(page).toHaveURL(`${h.base}/settings/stages/${grill?.id}`);
  await expect(editor).toBeVisible();
});

test("Back closes Delete Idea's question and leaves the Idea's sheet open", async ({
  page,
}) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    { title: "Search" },
  );
  await page.goto(`${h.base}/w/${ws.body.id}/i/${idea.body.id}`);
  const sheet = page.getByRole("dialog", { name: "Search" });
  await untilSheetRests(page);
  await sheet.getByRole("button", { name: "Delete Idea" }).click();
  await expect(alert(page)).toBeVisible();

  await page.goBack();

  await expect(alert(page)).toHaveCount(0);
  await expect(page).toHaveURL(`${h.base}/w/${ws.body.id}/i/${idea.body.id}`);
  await expect(sheet).toBeVisible();
});
