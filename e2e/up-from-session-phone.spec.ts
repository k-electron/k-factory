import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import {
  longestBlockFromEntrance,
  longestBlockWhileCrossing,
  outsideTheRule,
  recorded,
  recordMotion,
} from "./motion.ts";
import { openGrillSession, showTerminal } from "./session.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * Ticket 400 (spec #173): Up on a Session's page goes to its Idea's sheet over its board, the
 * Session's parent place (Storyboard 2), without growing history; closing a Session from its
 * page lands there too, in place of the Session's entry (Storyboard 11, step 3). Tickets 422 and
 * 600: the sheet crosses over with the board, its header alone, and draws its sections once the
 * page has crossed, so no frame of the move blocks 100 ms (design language §1.6 rules 5 and 10).
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

const historyLength = (page: Page) => page.evaluate(() => window.history.length);
const up = (page: Page) => page.getByRole("button", { name: "Up", exact: true });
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

test("Close Session on an Exited Session's notice lands on its Idea's sheet, and Back goes to the board", async ({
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

  await page.getByRole("button", { name: "Close Session", exact: true }).click();

  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/]+$/);
  await expect(sheet(page).getByRole("heading", { name: "Dark mode" })).toBeVisible();
  expect(await historyLength(page)).toBe(before);
  await expect.poll(() => h.tmux.hasSession(sessionId)).toBe(false);
  await page.goBack();
  await expect(page).toHaveURL(/\/w\/[^/]+$/);
});

/** The longest frame Up from a Session may block for, headless (design language §1.6 rule 10). */
const LONGEST_BLOCK_MS = 100;

/**
 * Takes Up from the Session's page to its Idea's sheet, and returns the longest frame the move
 * blocked for while something moved (the page crossing over, then the sheet's sections rising,
 * §1.6 rule 10) and whether the sheet's sections were drawn while the page still crossed over.
 */
async function upToTheSheet(page: Page, title: string) {
  await expect(sheet(page)).toHaveCount(0);
  await page.evaluate(() => {
    const w = window as unknown as { __sheetWhileCrossing?: boolean };
    new MutationObserver((_, watching) => {
      if (!document.querySelector('[role="dialog"] section[aria-label="Session"]'))
        return;
      watching.disconnect();
      w.__sheetWhileCrossing = document.documentElement.hasAttribute("data-page-move");
    }).observe(document, { childList: true, subtree: true });
  });
  const crossing = await longestBlockWhileCrossing(page, () => up(page).tap());
  const sliding = await longestBlockFromEntrance(
    page,
    // The Session section's rise, on the section's place in the sheet (issue 749).
    '[role="dialog"] [data-glide="session"]',
  );
  await expect(sheet(page).getByRole("heading", { name: title })).toBeVisible();
  const whileCrossing = await page.evaluate(
    () => (window as unknown as { __sheetWhileCrossing?: boolean }).__sheetWhileCrossing,
  );
  return { block: Math.max(crossing, sliding), whileCrossing };
}

test("Up from a Session with a conversation crosses over to the board and the sheet's header, then its sections draw", async ({
  page,
}) => {
  // Storyboard 4, step 1 to 4: a Grill's turn ends on its questions, in plain text.
  const world = worldOf(h);
  const alpha = await world.workspace("alpha");
  const sharing = await world.idea(alpha, "Share sheet");
  await world.move(sharing, "Grill", "Grill");
  await world.synced();
  const session = await world.sessionOf(sharing);
  await h.send(session, "/grill-questions");
  await expect.poll(() => h.screen(session)).toContain("> ");
  await page.goto(`${h.base}/w/${alpha}`);
  await page.goto(`${h.base}/s/${session}`);
  await expect(page.getByRole("region", { name: "Reading view" })).toBeVisible();

  const { block, whileCrossing } = await upToTheSheet(page, "Share sheet");

  await expect(page).toHaveURL(`${h.base}/w/${alpha}/i/${sharing}`);
  expect(whileCrossing, "the sheet's sections wait for the board to cross over").toBe(
    false,
  );
  expect(block, `no frame of Up blocks ${LONGEST_BLOCK_MS} ms`).toBeLessThan(
    LONGEST_BLOCK_MS,
  );
  expect(outsideTheRule(await recorded(page))).toEqual([]);
  // The sheet is over the board, and the phone's Back closes it onto the board (ticket 400).
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/w/${alpha}`);
  await expect(sheet(page)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Share sheet", exact: true }),
  ).toBeVisible();
});

test("Up back to the sheet a Session was opened from crosses over the same way", async ({
  page,
}) => {
  // Storyboard 2, step 3 to 2: the way out retraces the way in.
  await openGrillSession(h, page);

  const { block, whileCrossing } = await upToTheSheet(page, "Dark mode");

  expect(whileCrossing, "the sheet's sections wait for the board to cross over").toBe(
    false,
  );
  expect(block, `no frame of Up blocks ${LONGEST_BLOCK_MS} ms`).toBeLessThan(
    LONGEST_BLOCK_MS,
  );
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});
