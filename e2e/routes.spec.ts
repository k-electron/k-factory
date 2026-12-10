/** An Idea offers its Stage's Routes (#63), on phone and desktop. */
import { resolve } from "node:path";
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

/** A Workspace with "Dark mode" at `stageName`, or in the Idea queue when none is given. */
async function workspaceWithIdea(stageName?: string) {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title: "Dark mode",
    },
  );
  if (stageName) {
    const stage = (await h.state()).stages.find((s) => s.name === stageName);
    await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: stage?.id });
  }
  return ws.body.id;
}

async function openIdea(page: Page, place: string) {
  await page
    .getByRole("region", { name: place })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
}

/** The Route buttons in the open Idea sheet, in order. */
function routeButtons(page: Page) {
  return page
    .getByRole("dialog")
    .getByRole("group", { name: "Routes" })
    .getByRole("button");
}

test("at Review the sheet offers Merged and Changes requested; Changes requested goes to Build and opens its Session", async ({
  page,
}) => {
  const wsId = await workspaceWithIdea("Review");
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Review");
  await expect(routeButtons(page)).toHaveText([
    "Merged → Retro",
    "Changes requested → Build",
  ]);

  await routeButtons(page).filter({ hasText: "Changes requested" }).click();
  await expect(page).toHaveURL(/\/s\//);
  const { ideas, stages, moves } = await h.state();
  expect(ideas[0]?.stageId).toBe(stages.find((s) => s.name === "Build")?.id);
  expect(moves.at(-1)?.routeName).toBe("Changes requested");
});

test("Finish takes the Idea to Done", async ({ page }) => {
  const wsId = await workspaceWithIdea("Retro");
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Retro");
  await routeButtons(page).filter({ hasText: "Finish" }).click();
  // Its Session still runs, so Finish asks first (#84).
  await page.getByRole("alertdialog").getByRole("button", { name: "Finish" }).click();
  await expect(page.getByRole("dialog")).toContainText("Done ·");
});

test("at Grill the sheet offers the next Stage and the detours", async ({ page }) => {
  const wsId = await workspaceWithIdea("Grill");
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Grill");
  await expect(routeButtons(page)).toHaveText([
    "Move to Spec",
    "Needs a prototype → Prototype",
    "Too big: chart a map → Wayfind",
    "Small: build it now → Build",
  ]);
});

test("from the Idea queue the first Stage is offered", async ({ page }) => {
  const wsId = await workspaceWithIdea();
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Idea queue");
  await expect(routeButtons(page)).toHaveText(["Move to Grill"]);
});

test("an Idea card's menu offers its Stage's Routes first", async ({ page }) => {
  const wsId = await workspaceWithIdea("Review");
  await page.goto(`${h.base}/w/${wsId}`);
  await page.getByRole("button", { name: "Actions for Dark mode" }).click();
  await expect(page.getByRole("menuitem").nth(0)).toHaveText("Merged → Retro");
  await expect(page.getByRole("menuitem").nth(1)).toHaveText("Changes requested → Build");
  await page.getByRole("menuitem").nth(1).click();
  await expect(page).toHaveURL(/\/s\//);
});
