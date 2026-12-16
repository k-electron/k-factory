import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { callout, expectCalloutAt } from "./callout.ts";
import { folderShown, pickFolder } from "./folders.ts";
import { showTerminal } from "./session.ts";
import { seedIdea, untilListCloses, untilListOpens, untilSheetRests } from "./sheet.ts";

/**
 * #170: a failed action says why beside its control, and keeps what the Owner typed
 * (docs/ux-principles.md, principle 8). Each failure is the server answering with an error.
 * Ticket 205: the reason is a Callout pinned to that control, which leaves focus where it was.
 */
let h: Harness;
let workspaceId: string;
const WHY = "The database is busy";

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  workspaceId = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
});

test.afterEach(async () => {
  await h.close();
});

/** Makes every `method` request to a path matching `path` fail, in the server's words. */
async function failing(page: Page, method: string, path: RegExp) {
  await page.route(path, (route) =>
    route.request().method() === method
      ? route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: WHY }),
        })
      : route.fallback(),
  );
}

async function openIdea(page: Page, title = "Dark mode") {
  await seedIdea(h, { title, workspaceId });
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: title, exact: true }).click();
  return page.getByRole("dialog");
}

test("a failed add keeps the Idea's title, its focus, and says why", async ({ page }) => {
  await failing(page, "POST", /\/api\/workspaces\/[^/]+\/ideas$/);
  await page.goto(`${h.base}/w/${workspaceId}`);
  const field = page.getByLabel("New Idea");
  await field.fill("Faster sync");
  await field.press("Enter");
  await expectCalloutAt(page, field, WHY);
  await expect(field).toHaveValue("Faster sync");
  await expect(field).toBeFocused();
});

test("a failed Move from Move to says why in the sheet", async ({ page }) => {
  const sheet = await openIdea(page);
  await failing(page, "POST", /\/api\/ideas\/[^/]+\/moves$/);
  await sheet.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await page.getByRole("option", { name: "Grill" }).click();
  await expectCalloutAt(
    page,
    sheet.getByRole("combobox", { name: "Move to: moves the Idea" }),
    WHY,
  );
});

test("a failed title save keeps the new title and says why", async ({ page }) => {
  const sheet = await openIdea(page);
  await failing(page, "PATCH", /\/api\/ideas\/[^/]+$/);
  await sheet.getByLabel("Title").fill("Dark mode, everywhere");
  await sheet.getByLabel("Notes").click();
  await expectCalloutAt(page, sheet.getByLabel("Title"), WHY);
  await expect(sheet.getByLabel("Title")).toHaveValue("Dark mode, everywhere");
  await expect(sheet.getByLabel("Notes")).toBeFocused();
});

test("a failed Idea delete keeps its dialog open and says why", async ({ page }) => {
  const sheet = await openIdea(page);
  await failing(page, "DELETE", /\/api\/ideas\/[^/]+$/);
  await sheet.getByRole("button", { name: "Delete Idea" }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expectCalloutAt(page, dialog.getByRole("button", { name: "Delete" }), WHY);
});

test("a failed Workspace rename and delete say why", async ({ page }) => {
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Workspace settings" }).click();
  const sheet = page.getByRole("dialog");
  await failing(page, "PATCH", /\/api\/workspaces\/[^/]+$/);
  await sheet.getByLabel("Name").fill("Renamed");
  await sheet.getByLabel("Name").blur();
  await expectCalloutAt(page, sheet.getByLabel("Name"), WHY);

  await failing(page, "DELETE", /\/api\/workspaces\/[^/]+$/);
  await sheet.getByRole("button", { name: "Delete Workspace" }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Delete Workspace" }).click();
  await expectCalloutAt(
    page,
    dialog.getByRole("button", { name: "Delete Workspace" }),
    WHY,
  );
});

test("a failed Route says why in the sheet", async ({ page }) => {
  const sheet = await openIdea(page);
  await failing(page, "POST", /\/api\/ideas\/[^/]+\/moves$/);
  await sheet.getByRole("button", { name: "Start Grill" }).click();
  await expectCalloutAt(page, sheet.getByRole("button", { name: "Start Grill" }), WHY);
  await expect(page).not.toHaveURL(/\/s\//);
});

test("each failed save says why under its own field, and keeps what was typed", async ({
  page,
}) => {
  const sheet = await openIdea(page);
  await failing(page, "PATCH", /\/api\/ideas\/[^/]+$/);
  const failures = callout(page, WHY);
  await sheet.getByLabel("Notes").fill("Follow the phone");
  // The Issue field is behind its row's Change (ticket 256), which opens it focused.
  await sheet.getByRole("button", { name: "Change the Issue" }).click();
  const issue = sheet.getByLabel("Issue", { exact: true });
  await expect(issue).toBeFocused();
  await expectCalloutAt(page, sheet.getByLabel("Notes"), WHY);
  await expect(failures).toHaveCount(1);
  await issue.fill("owner/repo#7");
  await sheet.getByLabel("Title").click();
  // The notes' failure stays while the Issue's shows at its own field, which stays open.
  await expect(failures).toHaveCount(2);
  await expect(sheet.getByLabel("Notes")).toHaveValue("Follow the phone");
  await expect(issue).toHaveValue("owner/repo#7");
});

test("a failed Close Session from the Idea's Session row says why", async ({ page }) => {
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${workspaceId}/ideas`,
    { title: "Dark mode" },
  );
  const grill = (await h.state()).stages.find((stage) => stage.name === "Grill");
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: grill?.id });
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await failing(page, "DELETE", /\/api\/sessions\/[^/]+$/);
  const close = sheet.getByRole("button", { name: /^(Stop|Close) Session$/ });
  await close.click();
  await expectCalloutAt(page, close, WHY);
});

test("a failed Workspace override says why", async ({ page }) => {
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Workspace settings" }).click();
  const sheet = page.getByRole("dialog");
  // Each tap once what it lands on has come to rest, as a finger's (issue 512).
  await untilSheetRests(page);
  await sheet.getByRole("combobox", { name: "Override a Stage" }).click();
  await untilListOpens(page);
  await page.getByRole("option").first().click();
  await failing(page, "PUT", /\/api\/workspaces\/[^/]+\/overrides\/[^/]+$/);
  await untilListCloses(page);
  await expect(sheet.getByLabel("Model").first()).toBeVisible();
  await untilSheetRests(page);
  await sheet.getByLabel("Model").first().click();
  await untilListOpens(page);
  await page.getByRole("option").nth(1).click();
  await expectCalloutAt(page, sheet.getByLabel("Model").first(), WHY);
});

test("a failed Close of an exited Session stays in its terminal and says why", async ({
  page,
}) => {
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${workspaceId}/ideas`,
    { title: "Dark mode" },
  );
  const grill = (await h.state()).stages.find((stage) => stage.name === "Grill");
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.body.id}/moves`,
    { to: grill?.id },
  );
  await page.goto(`${h.base}/s/${moved.body.sessionId}`);
  await showTerminal(page);
  await expect(page.locator(".xterm-rows")).toContainText("/grill-with-docs");
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.press("Control+U");
  await page.keyboard.type("/exit");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();

  await failing(page, "DELETE", /\/api\/sessions\/[^/]+$/);
  await page.getByRole("button", { name: "Close Session", exact: true }).click();
  await expectCalloutAt(
    page,
    page.getByRole("button", { name: "Close Session", exact: true }),
    WHY,
  );
  await expect(page).toHaveURL(/\/s\//);
});

test("a failed drag on the board says why at the chip", async ({ page }) => {
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${workspaceId}/ideas`,
    {
      title: "Dark mode",
    },
  );
  const review = (await h.state()).stages.find((stage) => stage.name === "Review");
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: review?.id });
  await page.goto(`${h.base}/w/${workspaceId}`);
  await failing(page, "POST", /\/api\/ideas\/[^/]+\/moves$/);
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await chip.focus();
  await page.keyboard.press("Space");
  await expect(page.locator("[id^=DndLiveRegion]")).toContainText("Picked up Dark mode");
  await page.evaluate(() => new Promise((done) => setTimeout(done, 0)));
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("[id^=DndLiveRegion]")).toContainText("over Retro");
  await page.keyboard.press("Space");
  await expectCalloutAt(page, chip, WHY);
});

test("a failed new Stage keeps its name and says why at the field", async ({ page }) => {
  await failing(page, "POST", /\/api\/stages$/);
  await page.goto(`${h.base}/settings`);
  const field = page.getByLabel("New Stage");
  await field.fill("Deploy");
  await field.press("Enter");
  await expectCalloutAt(page, field, WHY);
  await expect(field).toHaveValue("Deploy");
});

test("a failed new Workspace keeps its dialog and says why at Create", async ({
  page,
}) => {
  await failing(page, "POST", /\/api\/workspaces$/);
  await page.goto(h.base);
  // With a Workspace already there, Home's button for a new one says just "Workspace".
  await page.getByRole("button", { name: "New Workspace", exact: true }).click();
  const dialog = page.getByRole("dialog");
  // It opens beside that Workspace, in projects.
  await pickFolder(dialog, "alpha");
  const create = dialog.getByRole("button", { name: "Create “alpha”" });
  await create.click();
  await expectCalloutAt(page, create, WHY);
  await expect(folderShown(dialog)).toHaveText("alpha");
});
