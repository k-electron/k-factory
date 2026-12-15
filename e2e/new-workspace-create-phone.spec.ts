/**
 * Ticket 261 (Storyboard 14): New Workspace's Create names the folder it will use, where it is
 * pressed. The rows mark the folders that are git repos, and a folder that isn't one says so
 * under Create, which stays on, since a plain folder is allowed.
 */
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { folderRow, folderShown, pickFolder } from "./folders.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

async function newWorkspace(page: Page): Promise<Locator> {
  await page.goto(h.base);
  await page.getByRole("button", { name: "New Workspace" }).first().click();
  const dialog = page.getByRole("dialog", { name: "New Workspace" });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("Create names the folder shown, or the Name typed", async ({ page }) => {
  mkdirSync(join(h.root, "projects", "beta"));
  await h.api("POST", "/api/workspaces", { folder: join(h.root, "projects", "beta") });
  const dialog = await newWorkspace(page);
  await expect(folderShown(dialog)).toHaveText("projects");
  await expect(dialog.getByRole("button", { name: "Create “projects”" })).toBeEnabled();

  await pickFolder(dialog, "alpha");
  await expect(dialog.getByRole("button", { name: "Create “alpha”" })).toBeEnabled();
  await dialog.getByLabel("Name").fill("Alpha app");
  await expect(dialog.getByRole("button", { name: "Create “Alpha app”" })).toBeEnabled();
});

test("repo folders are marked, and a folder that isn't one says so under Create", async ({
  page,
}) => {
  mkdirSync(join(h.project, ".git"));
  mkdirSync(join(h.root, "projects", "notes"));
  mkdirSync(join(h.root, "projects", "beta"));
  await h.api("POST", "/api/workspaces", { folder: join(h.root, "projects", "beta") });
  const dialog = await newWorkspace(page);
  await expect(folderShown(dialog)).toHaveText("projects");

  await expect(folderRow(dialog, "alpha")).toHaveAccessibleDescription(/git repo/);
  await expect(folderRow(dialog, "notes")).not.toHaveAccessibleDescription(/git repo/);
  const line = dialog.getByText("projects isn't a git repo; Issues need one.");
  await expect(line).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Create “projects”" })).toBeEnabled();

  await pickFolder(dialog, "alpha");
  await expect(dialog.getByRole("button", { name: "Create “alpha”" })).toBeEnabled();
  await expect(dialog.getByText(/isn't a git repo/)).toHaveCount(0);
});
