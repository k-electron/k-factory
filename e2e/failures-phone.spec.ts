import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * #170: a failed action says why beside its control, and keeps what the Owner typed
 * (docs/ux-principles.md, principle 8). Each failure is the server answering with an error.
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
  await h.api("POST", `/api/workspaces/${workspaceId}/ideas`, { title });
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: title, exact: true }).click();
  return page.getByRole("dialog");
}

test("a failed add keeps the Idea's title and says why", async ({ page }) => {
  await failing(page, "POST", /\/api\/workspaces\/[^/]+\/ideas$/);
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByLabel("New Idea").fill("Faster sync");
  await page.getByRole("button", { name: "Add Idea" }).click();
  await expect(page.getByRole("alert").filter({ hasText: WHY })).toBeVisible();
  await expect(page.getByLabel("New Idea")).toHaveValue("Faster sync");
});

test("a failed Move from the Stage picker says why in the sheet", async ({ page }) => {
  const sheet = await openIdea(page);
  await failing(page, "POST", /\/api\/ideas\/[^/]+\/moves$/);
  await sheet.getByLabel("Stage").click();
  await page.getByRole("option", { name: "Grill" }).click();
  await expect(sheet.getByRole("alert").filter({ hasText: WHY })).toBeVisible();
});

test("a failed title save keeps the new title and says why", async ({ page }) => {
  const sheet = await openIdea(page);
  await failing(page, "PATCH", /\/api\/ideas\/[^/]+$/);
  await sheet.getByLabel("Title").fill("Dark mode, everywhere");
  await sheet.getByLabel("Notes").click();
  await expect(sheet.getByRole("alert").filter({ hasText: WHY })).toBeVisible();
  await expect(sheet.getByLabel("Title")).toHaveValue("Dark mode, everywhere");
});

test("a failed Idea delete keeps its dialog open and says why", async ({ page }) => {
  const sheet = await openIdea(page);
  await failing(page, "DELETE", /\/api\/ideas\/[^/]+$/);
  await sheet.getByRole("button", { name: "Delete Idea" }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(dialog.getByRole("alert").filter({ hasText: WHY })).toBeVisible();
});

test("a failed Workspace rename and delete say why", async ({ page }) => {
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Workspace settings" }).click();
  const sheet = page.getByRole("dialog");
  await failing(page, "PATCH", /\/api\/workspaces\/[^/]+$/);
  await sheet.getByLabel("Name").fill("Renamed");
  await sheet.getByLabel("Name").blur();
  await expect(sheet.getByRole("alert").filter({ hasText: WHY })).toBeVisible();

  await failing(page, "DELETE", /\/api\/workspaces\/[^/]+$/);
  await sheet.getByRole("button", { name: "Delete Workspace" }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Delete Workspace" }).click();
  await expect(dialog.getByRole("alert").filter({ hasText: WHY })).toBeVisible();
});

test("a failed Route says why in the sheet", async ({ page }) => {
  const sheet = await openIdea(page);
  await failing(page, "POST", /\/api\/ideas\/[^/]+\/moves$/);
  await sheet.getByRole("button", { name: "Start Grill" }).click();
  await expect(sheet.getByRole("alert").filter({ hasText: WHY })).toBeVisible();
  await expect(page).not.toHaveURL(/\/s\//);
});

test("each failed save says why under its own field, and keeps what was typed", async ({
  page,
}) => {
  const sheet = await openIdea(page);
  await failing(page, "PATCH", /\/api\/ideas\/[^/]+$/);
  const failures = sheet.getByRole("alert").filter({ hasText: WHY });
  await sheet.getByLabel("Notes").fill("Follow the phone");
  await sheet.getByLabel("Issue").click();
  await expect(failures).toHaveCount(1);
  await sheet.getByLabel("Issue").fill("owner/repo#7");
  await sheet.getByLabel("Title").click();
  // The notes' failure stays while the Issue's shows under its own field.
  await expect(failures).toHaveCount(2);
  await expect(sheet.getByLabel("Notes")).toHaveValue("Follow the phone");
  await expect(sheet.getByLabel("Issue")).toHaveValue("owner/repo#7");
});

test("a failed Close Session from the Idea's History says why", async ({ page }) => {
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
  await sheet.getByRole("button", { name: /^(Stop|Close) Session$/ }).click();
  await expect(sheet.getByRole("alert").filter({ hasText: WHY })).toBeVisible();
});

test("a failed Workspace override says why", async ({ page }) => {
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Workspace settings" }).click();
  const sheet = page.getByRole("dialog");
  await failing(page, "PUT", /\/api\/workspaces\/[^/]+\/overrides\/[^/]+$/);
  await sheet.getByLabel("Model").first().click();
  await page.getByRole("option").nth(1).click();
  await expect(sheet.getByRole("alert").filter({ hasText: WHY })).toBeVisible();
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
  await page.goto(`${h.base}/s/${moved.body.sessionId}?view=terminal`);
  await expect(page.locator(".xterm-rows")).toContainText("/grill-with-docs");
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.press("Control+U");
  await page.keyboard.type("/exit");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();

  await failing(page, "DELETE", /\/api\/sessions\/[^/]+$/);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: WHY })).toBeVisible();
  await expect(page).toHaveURL(/\/s\//);
});
