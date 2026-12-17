import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { showFlow } from "./flows.ts";
import { openGrillSession } from "./session.ts";
import { seedIdea } from "./sheet.ts";

/**
 * Ticket 401 (spec #173): a Session's view and a board's Flow tab are in the address (design
 * language 3.1). A link with either opens that place; switching either adds a history entry, so
 * the phone's Back undoes it; a sheet opened over the board keeps the board's Flow tab under it.
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const viewRadio = (page: Page, name: "Chat" | "TUI") =>
  page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });
const flowTab = (page: Page, name: RegExp) =>
  page.getByRole("tablist", { name: "Flows" }).getByRole("tab", { name });
const historyLength = (page: Page) => page.evaluate(() => window.history.length);

/** A Workspace with "Dark mode" at Grill, its Session running, and "Offline" queued. */
async function workspace() {
  const { workspaceId, ideaId } = await seedIdea(h);
  await seedIdea(h, { title: "Offline", workspaceId });
  const { stages, flows } = await h.state();
  const grill = stages.find((stage) => stage.name === "Grill");
  const moved = await h.api<{ sessionId: string }>("POST", `/api/ideas/${ideaId}/moves`, {
    to: grill?.id,
  });
  const wayfinder = flows.find((flow) => flow.name === "Wayfinder")?.id ?? "";
  return { workspaceId, sessionId: moved.body.sessionId, wayfinder };
}

test("a link with ?view= opens that view, whatever the Device chose last", async ({
  page,
}) => {
  const { sessionId } = await workspace();
  // A phone opens the Chat view with no choice yet; the link says the TUI view.
  await page.goto(`${h.base}/s/${sessionId}?view=tui`);
  await expect(viewRadio(page, "TUI")).toBeChecked();

  // The Device's choice is now the TUI view; the link says the Chat view.
  await viewRadio(page, "TUI").click();
  await page.goto(`${h.base}/s/${sessionId}?view=chat`);
  await expect(viewRadio(page, "Chat")).toBeChecked();
});

test("a link from before Chat and TUI, ?view=terminal or ?view=reading, opens the same view (ticket 814)", async ({
  page,
}) => {
  const { sessionId } = await workspace();
  await page.goto(`${h.base}/s/${sessionId}?view=terminal`);
  await expect(viewRadio(page, "TUI")).toBeChecked();
  await page.goto(`${h.base}/s/${sessionId}?view=reading`);
  await expect(viewRadio(page, "Chat")).toBeChecked();
});

test("switching the view adds a step, and Back returns to the view before", async ({
  page,
}) => {
  const { sessionId } = await workspace();
  await page.goto(`${h.base}/s/${sessionId}`);
  await expect(viewRadio(page, "Chat")).toBeChecked();

  await viewRadio(page, "TUI").click();
  await expect(page).toHaveURL(`${h.base}/s/${sessionId}?view=tui`);
  await expect(viewRadio(page, "TUI")).toBeChecked();

  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/s/${sessionId}`);
  await expect(viewRadio(page, "Chat")).toBeChecked();
});

test("Up after switching views still goes back to the Idea's sheet, growing nothing", async ({
  page,
}) => {
  await openGrillSession(h, page);
  const before = await historyLength(page);
  await viewRadio(page, "Chat").click();
  await expect(page).toHaveURL(/\?view=chat$/);

  await page.getByRole("button", { name: "Up", exact: true }).click();

  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/?]+$/);
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: "Dark mode" }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/w\/[^/?]+$/);
  expect(await historyLength(page)).toBe(before + 1);
});

test("a link with ?flow= opens that Flow's tab", async ({ page }) => {
  const { workspaceId, wayfinder } = await workspace();
  await page.goto(`${h.base}/w/${workspaceId}?flow=${wayfinder}`);
  await expect(flowTab(page, /Wayfinder/)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("region", { name: "Chart", exact: true })).toBeVisible();
});

test("switching the Flow tab adds a step, Back returns to the tab before, and a sheet keeps it", async ({
  page,
}) => {
  const { workspaceId, wayfinder } = await workspace();
  await page.goto(`${h.base}/w/${workspaceId}`);
  await expect(flowTab(page, /Grill/)).toHaveAttribute("aria-selected", "true");

  // Wayfinder holds nothing, so it waits under More (ticket 499).
  await showFlow(page, "Wayfinder");
  await expect(page).toHaveURL(`${h.base}/w/${workspaceId}?flow=${wayfinder}`);
  await expect(flowTab(page, /Wayfinder/)).toHaveAttribute("aria-selected", "true");

  // A sheet opened over the board keeps the board's Flow tab under it.
  await page.getByRole("button", { name: "Offline", exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`/w/${workspaceId}/i/[^/?]+\\?flow=${wayfinder}$`),
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await expect(page).toHaveURL(`${h.base}/w/${workspaceId}?flow=${wayfinder}`);
  await expect(flowTab(page, /Wayfinder/)).toHaveAttribute("aria-selected", "true");

  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/w/${workspaceId}`);
  await expect(flowTab(page, /Grill/)).toHaveAttribute("aria-selected", "true");
});

test("Up after switching views on a Session opened from elsewhere leaves nothing of it behind", async ({
  page,
}) => {
  const { workspaceId, sessionId } = await workspace();
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.goto(`${h.base}/s/${sessionId}`);
  await viewRadio(page, "TUI").click();
  await expect(page).toHaveURL(/\?view=tui$/);

  await page.getByRole("button", { name: "Up", exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`/w/${workspaceId}/i/[^/?]+$`));
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: "Dark mode" }),
  ).toBeVisible();
  // Back from the sheet goes where the Session was opened from, never into either of its views.
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/w/${workspaceId}`);
});
