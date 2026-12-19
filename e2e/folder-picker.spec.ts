import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import {
  breadcrumbs,
  folderRow,
  folderRows,
  folderShown,
  pickFolder,
} from "./folders.ts";
import { shiftDuring } from "./motion.ts";

/**
 * Ticket 7: a new Workspace's folder is picked from the Host's folders under Home instead of
 * typed (design language 3.11, ADR 0042). The harness's own folder stands in for Home.
 */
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
  await page
    .getByRole("button", { name: /Workspace$/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // Measured once it has finished opening, since it grows into place; the rows' foot fade runs on
  // their scroll, not a clock (ticket 858).
  await dialog.evaluate((el) =>
    Promise.all(
      el
        .getAnimations({ subtree: true })
        .filter((each) => each.timeline === document.timeline)
        .map((each) => each.finished),
    ),
  );
  return dialog;
}

test("a new Workspace's folder is picked by tapping down through the Host's folders", async ({
  page,
  isMobile,
}) => {
  const dialog = await newWorkspace(page);
  if (isMobile) {
    // On a phone the dialog fills the screen, so the folders get its height.
    const box = await dialog.boundingBox();
    const screen = page.viewportSize();
    expect(box?.width).toBe(screen?.width);
    expect(box?.height).toBe(screen?.height);
  }

  // It opens at Home, with no Workspace yet. Home itself can't be picked.
  await expect(folderShown(dialog)).toHaveText("Home");
  const create = dialog.getByRole("button", { name: "Create Workspace" });
  await expect(create).toBeDisabled();

  await pickFolder(dialog, "projects", "alpha");
  await expect(breadcrumbs(dialog).getByRole("button")).toHaveText(["Home", "projects"]);
  await expect(dialog).toContainText("No folders in alpha.");
  // The folder shown is the one picked, and its name stands in for the Workspace's.
  await expect(dialog.getByLabel("Name")).toHaveAttribute("placeholder", "alpha");

  await dialog.getByRole("button", { name: "Create “alpha”" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("alpha");
  expect((await h.state()).workspaces.map((w) => w.folder)).toEqual([h.project]);
});

test("the picker opens beside the newest Workspace, marks its folder, filters, and climbs back up", async ({
  page,
}) => {
  mkdirSync(join(h.root, "projects", "beta"));
  await h.api("POST", "/api/workspaces", { folder: h.project, name: "Alpha app" });
  const dialog = await newWorkspace(page);

  await expect(folderShown(dialog)).toHaveText("projects");
  await expect(folderRow(dialog, "alpha")).toHaveAccessibleDescription(
    "Workspace Alpha app",
  );

  await dialog.getByLabel("Filter").fill("BE");
  await expect(folderRows(dialog).getByRole("button")).toHaveText(["beta"]);

  await breadcrumbs(dialog).getByRole("button", { name: "Home" }).click();
  await expect(folderShown(dialog)).toHaveText("Home");
  // The filter was for the folder it was typed in.
  await expect(dialog.getByLabel("Filter")).toHaveValue("");
  await expect(folderRow(dialog, "projects")).toBeVisible();
});

test("a folder that can't be read says so where its folders go, and Retry reads it again", async ({
  page,
}) => {
  let fail = true;
  await page.route(/\/api\/folders/, (route) =>
    fail
      ? route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({
            error: "The Host won't let k-factory read that folder",
          }),
        })
      : route.continue(),
  );
  const dialog = await newWorkspace(page);

  // A failed read is failing work, announced as an alert (ticket 474, design language 3.2).
  const failed = dialog
    .getByRole("alert")
    .filter({ hasText: "Couldn't read this folder" });
  await expect(failed).toContainText("The Host won't let k-factory read that folder");
  fail = false;
  await failed.getByRole("button", { name: "Retry" }).click();
  await expect(folderRow(dialog, "projects")).toBeVisible();
});

test("folders are thumb-sized rows, and moving between them shifts nothing", async ({
  page,
  isMobile,
}) => {
  const dialog = await newWorkspace(page);
  const row = folderRow(dialog, "projects");
  await expect(row).toBeVisible();
  expect((await row.boundingBox())?.height).toBeGreaterThanOrEqual(isMobile ? 44 : 36);

  const shift = await shiftDuring(page, async () => {
    await pickFolder(dialog, "projects");
    await pickFolder(dialog, "alpha");
    await breadcrumbs(dialog).getByRole("button", { name: "Home" }).click();
    await expect(folderShown(dialog)).toHaveText("Home");
  });
  expect(shift).toBeLessThan(0.001);
});

test("Create waits while the next folder opens, so it never acts on the one being left", async ({
  page,
}) => {
  const dialog = await newWorkspace(page);
  await pickFolder(dialog, "projects");
  // Create names the folder it acts on, so it is found by its first word here.
  const create = dialog.getByRole("button", { name: /^Create\b/ });
  await expect(create).toHaveText("Create “projects”");
  await expect(create).toBeEnabled();

  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/api\/folders/, async (route) => {
    await held;
    await route.continue();
  });
  await folderRow(dialog, "alpha").click();
  // projects is still shown until alpha's folders land, but it is no longer the one picked.
  await expect(create).toBeDisabled();
  release();
  await expect(folderShown(dialog)).toHaveText("alpha");
  await expect(create).toBeEnabled();
  await expect(create).toHaveText("Create “alpha”");
});
