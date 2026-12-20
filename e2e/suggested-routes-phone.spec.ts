/**
 * Ticket 895 (spec #894, ADR 0072): where Matt Pocock's process calls for one next step, the Idea
 * sheet recommends it first, "Suggested:" and its reason in the quiet line under its Button; the
 * next Route shows with its own reason, the rest carry theirs in Move to, and the Flow picker
 * shows the picked Flow's line on when to pick it under its trigger. On a 390 x 844 phone.
 */
import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openIdeaSheet, seedIdea, untilListCloses, untilListOpens } from "./sheet.ts";

let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await page.setViewportSize({ width: 390, height: 844 });
});

test.afterEach(async () => {
  await h.close();
});

/** Opens the sheet of "Dark mode", at `stageName` or in the Idea queue. */
async function openIdea(page: Page, stageName?: string): Promise<Locator> {
  const { workspaceId } = await seedIdea(h, { at: stageName });
  return openIdeaSheet(page, h, workspaceId, "Dark mode");
}

/** The Buttons among the sheet's Routes. */
const routeButtons = (sheet: Locator) =>
  sheet.getByRole("group", { name: "Routes" }).getByRole("button");

/** Whether `element` sits wholly inside the screen, with no scrolling. */
async function onFirstScreen(page: Page, element: Locator): Promise<boolean> {
  const box = await element.boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  return box !== null && box.y >= 0 && box.y + box.height <= height;
}

test("at Spec, Move to Tickets is suggested first with its reason, and Needs more grilling is outline with its own", async ({
  page,
}) => {
  const sheet = await openIdea(page, "Spec");
  const routes = sheet.getByRole("group", { name: "Routes" });
  await expect(routeButtons(sheet)).toHaveText([
    "Move to Tickets",
    "Needs more grilling → Grill",
  ]);
  const tickets = routeButtons(sheet).first();
  // Once the Session hands its turn back, the suggested Route is the sheet's one default.
  await expect(tickets).toHaveAttribute("data-variant", "default");
  await expect(tickets).toHaveAccessibleDescription(
    /^Suggested: Cut it into tracer-bullet tickets/,
  );
  const reason = routes.getByText("Suggested: Cut it into tracer-bullet tickets", {
    exact: true,
  });
  await expect(reason).toBeVisible();
  const grilling = routeButtons(sheet).nth(1);
  await expect(grilling).toHaveAttribute("data-variant", "outline");
  await expect(grilling).toHaveAccessibleDescription(/^If the spec left questions open/);
  await expect(
    routes.getByText("If the spec left questions open", { exact: true }),
  ).toBeVisible();
  // The reason sits under its Button, and the next Route under the reason.
  const [button, line, next] = await Promise.all(
    [tickets, reason, grilling].map((each) => each.boundingBox()),
  );
  expect(line?.y ?? 0).toBeGreaterThan((button?.y ?? 0) + (button?.height ?? 0) - 1);
  expect(next?.y ?? 0).toBeGreaterThan((line?.y ?? 0) + (line?.height ?? 0) - 1);
  await expect.poll(() => onFirstScreen(page, grilling)).toBe(true);
});

test("a Route in Move to carries its reason", async ({ page }) => {
  // Spec's two Routes are Buttons, so a third leads Move to.
  const { workspaceId } = await seedIdea(h, { at: "Spec" });
  const { stages } = await h.state();
  const id = (name: string) => stages.find((each) => each.name === name)?.id;
  const added = await h.api<{ id: string }>("POST", `/api/stages/${id("Spec")}/routes`, {
    name: "Back to the map",
    to: id("Chart"),
  });
  await h.api("PATCH", `/api/routes/${added.body.id}`, {
    reason: "The way turned foggy again",
  });
  const sheet = await openIdeaSheet(page, h, workspaceId, "Dark mode");
  await sheet.getByRole("combobox", { name: "Move to: moves the Idea" }).tap();
  await untilListOpens(page);
  const list = page.getByRole("dialog", { name: "Places to move the Idea to" });
  await expect(
    list.getByRole("option", { name: "Back to the map → Chart" }),
  ).toHaveAccessibleDescription("The way turned foggy again. Opens a Session");
});

test("the Flow picker shows the picked Flow's line under its trigger, and the line follows a new pick", async ({
  page,
}) => {
  const sheet = await openIdea(page);
  const picker = sheet.getByRole("combobox", { name: "Flow" });
  await expect(picker).toHaveText(/^Grill/);
  await expect(picker).toHaveAccessibleDescription(
    "Most Ideas start here: grill it into shape",
  );
  const line = sheet.getByText("Most Ideas start here: grill it into shape", {
    exact: true,
  });
  await expect(line).toBeVisible();
  const [trigger, under] = await Promise.all([picker.boundingBox(), line.boundingBox()]);
  expect(under?.y ?? 0).toBeGreaterThan((trigger?.y ?? 0) + (trigger?.height ?? 0) - 1);

  await picker.tap();
  await untilListOpens(page);
  await page.getByRole("option", { name: /^Small\b/ }).tap();
  await untilListCloses(page);
  await expect(sheet.getByRole("button", { name: "Start Small" })).toBeVisible();
  await expect(picker).toHaveAccessibleDescription(
    "Fits one context window: grill, then build",
  );
  await expect(
    sheet.getByText("Fits one context window: grill, then build", { exact: true }),
  ).toBeVisible();
  await expect(line).toHaveCount(0);
});
