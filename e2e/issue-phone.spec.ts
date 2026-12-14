import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Adds "Dark mode" to a Workspace, moves it to Grill from its sheet, and reopens the sheet. */
async function moveToGrill(page: Page) {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Dark mode" });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await page.getByRole("option", { name: "Grill" }).click();
  await expect(page).toHaveURL(/\/s\//);
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page
    .getByRole("region", { name: "Grill" })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
}

/** The Idea's Issue as its sheet shows it: a row under On GitHub (ticket 256). */
const issueRow = (page: Page) =>
  page
    .getByRole("region", { name: "On GitHub" })
    .getByRole("link", { name: "Issue #41, Dark mode, on GitHub" });

test("adding an Idea gives it its Issue while it waits in the Idea queue", async ({
  page,
}) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Dark mode" });
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  await expect(issueRow(page)).toBeVisible();
});

test("entering the Pipeline gives the Idea its Issue", async ({ page }) => {
  await moveToGrill(page);
  await expect(issueRow(page)).toBeVisible();
});

test("with no GitHub repo the Idea says why it has no Issue", async ({ page }) => {
  writeFileSync(join(h.project, "no-github"), "");
  await moveToGrill(page);
  await expect(page.getByLabel("Issue", { exact: true })).toHaveValue("");
  await expect(page.getByText("No Issue was opened: no git remotes found")).toBeVisible();
});

test("with no GitHub repo a newly added Idea says why it has no Issue", async ({
  page,
}) => {
  writeFileSync(join(h.project, "no-github"), "");
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Dark mode" });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  await expect(page.getByText("No Issue was opened: no git remotes found")).toBeVisible();
});
