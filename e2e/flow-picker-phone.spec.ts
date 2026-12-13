/**
 * Ticket 253 (ADR 0047): an Idea in the Idea queue starts on a Flow picked from one list, with
 * one Start button whose words follow the pick, rather than a button per Flow. Phone first.
 * Ticket 438: the list is a Combobox, since the Flows pass about ten at three times their number
 * (design language §2, the worked example): its filter sits above the list and takes no focus
 * when a tap opens it, so a phone's keyboard stays down.
 */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import type { AppState, Flow } from "../src/shared/api.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { expectCalloutAt } from "./callout.ts";

let h: Harness;
let workspaceId: string;
const WHY = "The database is busy";

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  workspaceId = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  await h.api("POST", `/api/workspaces/${workspaceId}/ideas`, { title: "Dark mode" });
});

test.afterEach(async () => {
  await h.close();
});

/** Opens the queued Idea's sheet. */
async function openIdea(page: Page) {
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  return page.getByRole("dialog");
}

/** The buttons among the sheet's Routes: where an Idea goes next. */
const routeButtons = (page: Page) =>
  page.getByRole("dialog").getByRole("group", { name: "Routes" }).getByRole("button");

/** Picks the Flow named `name` in the sheet's Flow picker. */
async function pickFlow(page: Page, name: string) {
  await page.getByRole("dialog").getByRole("combobox", { name: "Flow" }).click();
  await page.getByRole("option", { name: new RegExp(`^${name}\\b`) }).click();
}

/** Whether `field` sits wholly inside the screen, with no scrolling. */
async function onFirstScreen(page: Page, field: ReturnType<Page["getByLabel"]>) {
  const box = await field.boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  return box !== null && box.y >= 0 && box.y + box.height <= height;
}

test("a queued Idea offers one Flow picker on Grill and one Start, and its Title stays on the first screen", async ({
  page,
}) => {
  const sheet = await openIdea(page);
  await expect(routeButtons(page)).toHaveText(["Start Grill"]);
  await expect(sheet.getByRole("combobox", { name: "Flow" })).toHaveText(/^Grill/);
  // Polled: the sheet is still sliding up as it opens.
  await expect.poll(() => onFirstScreen(page, sheet.getByLabel("Title"))).toBe(true);
});

test("each Flow in the picker shows its colour dot, its name and its line", async ({
  page,
}) => {
  await openIdea(page);
  await page.getByRole("dialog").getByRole("combobox", { name: "Flow" }).click();
  const options = page.getByRole("option");
  await expect(options).toHaveCount(8);
  await expect(options.nth(1)).toContainText("Small");
  await expect(options.nth(1)).toContainText(
    "Work with no tickets: grill, implement, review",
  );
  const dotColour = (index: number) =>
    options
      .nth(index)
      .locator("[data-flow-dot]")
      .evaluate((dot) => getComputedStyle(dot).backgroundColor);
  const colours = await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(dotColour));
  expect(new Set(colours).size).toBe(8);
});

test("a tap opens the Flows with the keyboard down, and typing in the filter narrows them", async ({
  page,
}) => {
  const sheet = await openIdea(page);
  await expect(sheet.getByRole("combobox", { name: "Flow" })).toHaveText(/^Grill/);
  await expect(routeButtons(page)).toHaveText(["Start Grill"]);
  await sheet.getByRole("combobox", { name: "Flow" }).tap();
  await expect(page.getByRole("option")).toHaveCount(8);
  const filter = page.getByRole("combobox", { name: "Filter", exact: true });
  await expect(filter).toBeVisible();
  // Nothing the Owner can type into has focus, so a phone shows no keyboard.
  await expect(filter).not.toBeFocused();
  expect(
    await page.evaluate(
      () => document.activeElement?.matches("input, textarea") ?? false,
    ),
  ).toBe(false);
  await filter.tap();
  await filter.fill("diag");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.getByRole("option", { name: /^Diagnose\b/ }).tap();
  await expect(routeButtons(page)).toHaveText(["Start Diagnose"]);
  await expect(sheet.getByRole("combobox", { name: "Flow", exact: true })).toHaveText(
    /^Diagnose/,
  );
  // The pick closed the list and left the sheet open.
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(sheet).toBeVisible();
});

test("picking Small makes it Start Small, which starts the Small Flow with its Prompt typed", async ({
  page,
}) => {
  await openIdea(page);
  await pickFlow(page, "Small");
  await expect(routeButtons(page)).toHaveText(["Start Small"]);
  await routeButtons(page).click();
  await expect(page).toHaveURL(/\/s\//);
  const state = await h.state();
  const idea = state.ideas[0];
  expect(state.flows.find((f) => f.id === idea?.flowId)?.name).toBe("Small");
  expect(state.stages.find((s) => s.id === idea?.stageId)?.name).toBe("Grill");
  await eventually(() =>
    expect(h.launches()[0]?.pastes[0]).toMatch(/^\/grill-with-docs/),
  );
});

test("with the Flows at three times their number, the picker lists them all and still one Start shows", async ({
  page,
}) => {
  // More Flows than the defaults, as the Owner's own would add: each a line through Grill.
  await page.route("**/api/state", async (route) => {
    const response = await route.fetch();
    const state = (await response.json()) as AppState;
    const grill = state.flows[0] as Flow;
    const more = Array.from({ length: 16 }, (_, index) => ({
      ...grill,
      id: `more-${index}`,
      name: `More ${index + 1}`,
      description: "A Flow of the Owner's own",
    }));
    await route.fulfill({
      response,
      json: { ...state, flows: [...state.flows, ...more] },
    });
  });
  const sheet = await openIdea(page);
  await expect(routeButtons(page)).toHaveText(["Start Grill"]);
  // Polled: the sheet is still sliding up as it opens.
  await expect.poll(() => onFirstScreen(page, sheet.getByLabel("Title"))).toBe(true);
  await sheet.getByRole("combobox", { name: "Flow" }).click();
  await expect(page.getByRole("option")).toHaveCount(24);
});

test("a failed start says why at Start, and keeps the Flow picked", async ({ page }) => {
  await page.route(/\/api\/ideas\/[^/]+\/moves$/, (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: WHY }),
    }),
  );
  const sheet = await openIdea(page);
  await pickFlow(page, "Small");
  await routeButtons(page).click();
  await expectCalloutAt(page, routeButtons(page), WHY);
  await expect(sheet.getByRole("combobox", { name: "Flow" })).toHaveText(/^Small/);
  await expect(routeButtons(page)).toHaveText(["Start Small"]);
  await expect(page).not.toHaveURL(/\/s\//);
});

test("a Flow's line is changed in Settings and shows in the picker", async ({ page }) => {
  await page.goto(`${h.base}/settings`);
  const field = page.getByRole("region", { name: "Flows" }).getByLabel("Small");
  await expect(field).toHaveValue("Work with no tickets: grill, implement, review");
  await field.fill("A quick fix, no tickets");
  await field.blur();
  await eventually(async () =>
    expect((await h.state()).flows.find((f) => f.name === "Small")?.description).toBe(
      "A quick fix, no tickets",
    ),
  );
  await openIdea(page);
  await page.getByRole("dialog").getByRole("combobox", { name: "Flow" }).click();
  await expect(page.getByRole("option", { name: /^Small/ })).toContainText(
    "A quick fix, no tickets",
  );
});
