/**
 * Ticket 256 (Storyboard 5, step 2): an Idea's sheet opens its Issue on GitHub in one tap, from
 * an Issue row under On GitHub. Relinking it is one level down, behind Change; an Idea with no
 * Issue says why and offers the field.
 */
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { untilSheetRests } from "./sheet.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Adds "Dark mode" to a new Workspace and opens its sheet once the board has read its Issue. */
async function openDarkMode(page: Page) {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Dark mode" });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  return page.getByRole("dialog", { name: "Dark mode" });
}

const issueLink = (page: Page) =>
  page
    .getByRole("region", { name: "On GitHub" })
    .getByRole("link", { name: /^Issue #\d+, .*on GitHub$/ });

test("an Idea's Issue row opens that Issue on GitHub in a new tab", async ({ page }) => {
  await openDarkMode(page);
  const link = issueLink(page);
  await expect(link).toHaveAccessibleName("Issue #41, Dark mode, on GitHub");
  await expect(link).toHaveAttribute(
    "href",
    "https://github.com/example/project/issues/41",
  );
  await expect(link).toHaveAttribute("target", "_blank");
  // Relinking is one level down: no Issue field until Change.
  await expect(page.getByLabel("Issue", { exact: true })).toHaveCount(0);
});

test("Change reveals the Issue field, and a new number saved on blur moves the link", async ({
  page,
}) => {
  const sheet = await openDarkMode(page);
  await expect(issueLink(page)).toBeVisible();
  await sheet.getByRole("button", { name: "Change the Issue" }).click();
  const field = sheet.getByLabel("Issue", { exact: true });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("#41");
  await field.fill("#7");
  await field.blur();
  await expect(issueLink(page)).toHaveAttribute(
    "href",
    "https://github.com/example/project/issues/7",
  );
  await expect(sheet.getByLabel("Issue", { exact: true })).toHaveCount(0);
});

test("an Idea with no Issue says why and offers the Issue field", async ({ page }) => {
  writeFileSync(join(h.project, "no-github"), "");
  const sheet = await openDarkMode(page);
  await expect(
    sheet.getByText("No Issue was opened: no git remotes found"),
  ).toBeVisible();
  await expect(sheet.getByLabel("Issue", { exact: true })).toHaveValue("");
  await expect(issueLink(page)).toHaveCount(0);
});

test("a queued Idea's Issue sits under its fields, since starting is its sheet's job", async ({
  page,
}) => {
  const sheet = await openDarkMode(page);
  const row = issueLink(page);
  await expect(row).toBeVisible();
  // Measured where the sections rest, not partway through their rise.
  await untilSheetRests(page);
  const notes = await sheet.getByLabel("Notes").boundingBox();
  const issue = await row.boundingBox();
  expect(notes && issue && issue.y > notes.y + notes.height).toBe(true);
});
