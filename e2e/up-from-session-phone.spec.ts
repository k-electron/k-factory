import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession, showTerminal } from "./session.ts";

/**
 * Ticket 400 (spec #173): Up on a Session's page goes to its Idea's sheet over its board, the
 * Session's parent place (Storyboard 2), without growing history; closing a Session from its
 * page lands there too, in place of the Session's entry (Storyboard 11, step 3).
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const historyLength = (page: Page) => page.evaluate(() => window.history.length);
const up = (page: Page) => page.getByRole("button", { name: "Back", exact: true });
const sheet = (page: Page) => page.getByRole("dialog");

/** A Workspace with the Idea "Dark mode" at Grill, its Session open, and where each lives. */
async function grillSession() {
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
  const grill = (await h.state()).stages.find((stage) => stage.name === "Grill");
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.body.id}/moves`,
    { to: grill?.id },
  );
  return {
    workspaceId: ws.body.id,
    ideaId: idea.body.id,
    sessionId: moved.body.sessionId,
  };
}

test("Up from a Session opened from its Idea's sheet goes back to the sheet", async ({
  page,
}) => {
  await openGrillSession(h, page);
  const before = await historyLength(page);

  await up(page).click();

  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/]+$/);
  await expect(sheet(page).getByRole("heading", { name: "Dark mode" })).toBeVisible();
  expect(await historyLength(page)).toBe(before);
  // The phone's Back from the sheet closes it onto the board.
  await page.goBack();
  await expect(page).toHaveURL(/\/w\/[^/]+$/);
  await expect(sheet(page)).toHaveCount(0);
});

test("Up from a Session opened from elsewhere puts its Idea's sheet in the Session's place", async ({
  page,
}) => {
  const { workspaceId, ideaId, sessionId } = await grillSession();
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.goto(`${h.base}/s/${sessionId}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dark mode");
  const before = await historyLength(page);

  await up(page).click();

  await expect(page).toHaveURL(`${h.base}/w/${workspaceId}/i/${ideaId}`);
  await expect(sheet(page).getByRole("heading", { name: "Dark mode" })).toBeVisible();
  expect(await historyLength(page)).toBe(before);
  // Back goes where the Session was opened from, never into the Session again.
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/w/${workspaceId}`);
  await expect(sheet(page)).toHaveCount(0);
});

test("Close on an Exited Session's notice lands on its Idea's sheet, and Back goes to the board", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  const before = await historyLength(page);
  await showTerminal(page);
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.press("Control+U");
  await page.keyboard.type("/exit");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();

  await page.getByRole("button", { name: "Close", exact: true }).click();

  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/]+$/);
  await expect(sheet(page).getByRole("heading", { name: "Dark mode" })).toBeVisible();
  expect(await historyLength(page)).toBe(before);
  await expect.poll(() => h.tmux.hasSession(sessionId)).toBe(false);
  await page.goBack();
  await expect(page).toHaveURL(/\/w\/[^/]+$/);
});
