import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { addPull } from "../test/fixtures/fake-repo.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { untilSheetRests } from "./sheet.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * Ticket 632 (Storyboards 5, 7 and 8; grill 2026-12-15-add-decision-first-screen): on an
 * iPhone's shorter first screen, 390 × 664 as Safari shows it, the sheet keeps its order by the
 * job. On GitHub leads only once a PR closes the Issue (or its Issue has something to say), and
 * Move to sits under Progress, so a map's Add decision and its first Route both show in the
 * first screen.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const IPHONE = { width: 390, height: 664 };

/** "Onboarding tour" at Chart on the Wayfinder Flow, with its Session, as Storyboard 8 has it. */
async function charting(): Promise<string> {
  const world = worldOf(h);
  const ws = await world.workspace("alpha");
  const tour = await world.idea(ws, "Onboarding tour");
  await world.move(tour, "Chart", "Wayfinder");
  await world.synced();
  await world.sessionOf(tour);
  return ws;
}

async function openSheet(page: Page, ws: string): Promise<Locator> {
  await page.goto(`${h.base}/w/${ws}`);
  await page.getByRole("button", { name: "Onboarding tour", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Onboarding tour" })).toBeVisible();
  await untilSheetRests(page);
  return sheet;
}

const top = async (each: Locator) => (await each.boundingBox())?.y ?? Number.NaN;

test("at Chart with no PR, Add decision and the first Route show in an iPhone's first screen", async ({
  page,
}) => {
  await page.setViewportSize(IPHONE);
  const sheet = await openSheet(page, await charting());

  const addDecision = sheet.getByRole("button", { name: "Add decision" });
  const firstRoute = sheet.getByRole("button", { name: "Move to Wayfind" });
  await expect(addDecision).toBeInViewport({ ratio: 1 });
  await expect(firstRoute).toBeInViewport({ ratio: 1 });

  // Before a PR, the Issue's row is a link out: On GitHub sits under the fields.
  const github = sheet.getByRole("region", { name: "On GitHub" });
  expect(await top(github)).toBeGreaterThan(await top(sheet.getByLabel("Title")));
  // Move to, the way off the Routes, sits under Progress.
  const moveTo = sheet.getByRole("combobox", { name: "Move to" });
  expect(await top(moveTo)).toBeGreaterThan(await top(addDecision));
  expect(await top(firstRoute)).toBeLessThan(await top(addDecision));
});

test("once a PR closes the Issue, On GitHub leads again, above the Routes", async ({
  page,
}) => {
  await page.setViewportSize(IPHONE);
  const ws = await charting();
  addPull(h.project, {
    title: "Onboarding tour",
    branch: "tour/onboarding",
    body: "Closes #41",
  });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  const sheet = await openSheet(page, ws);

  const github = sheet.getByRole("region", { name: "On GitHub" });
  await expect(github.getByRole("link", { name: /^PR #\d+, open/ })).toBeVisible();
  expect(await top(github)).toBeLessThan(
    await top(sheet.getByRole("button", { name: "Move to Wayfind" })),
  );
});

test("an Idea with no Issue keeps On GitHub above the Routes, where its row says why", async ({
  page,
}) => {
  await page.setViewportSize(IPHONE);
  writeFileSync(join(h.project, "no-github"), "");
  const world = worldOf(h);
  const ws = await world.workspace("alpha");
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Onboarding tour",
  });
  await world.move(body.id, "Grill", "Grill");
  const sheet = await openSheet(page, ws);

  const github = sheet.getByRole("region", { name: "On GitHub" });
  await expect(github).toContainText("No Issue was opened");
  expect(await top(github)).toBeLessThan(
    await top(sheet.getByRole("group", { name: "Routes" })),
  );
});
