import { expect, type Page } from "@playwright/test";
import type { Harness } from "../test/harness.ts";
import { untilListOpens, untilSheetRests } from "./sheet.ts";

/**
 * Moves a fresh Idea to Grill in the UI, which opens its Session's terminal, and returns the
 * Session's id once the stand-in shows the Grill Prompt, typed in and not sent.
 */
export async function openGrillSession(h: Harness, page: Page): Promise<string> {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Dark mode" });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  await pickInMoveTo(page, "Grill");
  await expect(page).toHaveURL(/\/s\//);
  await expect(page.locator(".xterm-rows")).toContainText("/grill-with-docs");
  await pageChanged(page);
  return new URL(page.url()).pathname.split("/").at(-1) ?? "";
}

/**
 * Picks `place` in the open Idea sheet's Move to as a finger would: once the sheet has come to
 * rest and the list has finished opening, so the tap lands on the item it was aimed at (issue
 * 590, the same rule as issue 773's tap outside the list).
 */
export async function pickInMoveTo(page: Page, place: string): Promise<void> {
  await untilSheetRests(page);
  await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  const option = page.getByRole("option", { name: place });
  await expect(option).toBeVisible();
  await untilListOpens(page);
  await option.click();
}

/**
 * Waits until the stand-in Claude Code shows the Grill Prompt in Session `sessionId`'s pane,
 * typed in and not sent. Only then is its terminal in raw mode: a line typed sooner reaches it
 * with Enter turned into a line feed, a new line in its input rather than a sent line (#315).
 */
export async function untilGrillPromptShows(
  h: Harness,
  sessionId: string,
): Promise<void> {
  await expect.poll(() => h.screen(sessionId)).toContain("/grill-with-docs");
}

/**
 * Sends `line` to Session `sessionId`'s stand-in Claude Code and waits for its pane to show
 * `seen`, which is the stand-in's reply to a plain line unless named.
 */
export async function sendAndWait(
  h: Harness,
  sessionId: string,
  line: string,
  seen = `got: ${line}`,
): Promise<void> {
  await h.send(sessionId, line);
  await expect.poll(() => h.screen(sessionId)).toContain(seen);
}

/**
 * Sends `line` to Session `sessionId`'s stand-in Claude Code and waits for the page's terminal to
 * show its answer: its reply, or for a `/transcript` line, that it wrote the transcript.
 */
export async function sendAndSee(
  page: Page,
  h: Harness,
  sessionId: string,
  line: string,
): Promise<void> {
  await h.send(sessionId, line);
  await expect(page.locator(".xterm-rows")).toContainText(
    line.startsWith("/transcript") ? "wrote transcript" : `got: ${line}`,
  );
}

/**
 * Sends `/work` to Session `sessionId`'s stand-in Claude Code, which takes the turn and keeps at
 * it, so the Session is Working (#354) until a line is sent or the Owner interrupts it.
 */
export async function startWork(h: Harness, sessionId: string): Promise<void> {
  await h.send(sessionId, "/work");
  await expect.poll(() => h.screen(sessionId)).toContain("working on it");
}

/**
 * Answers the question Finish asks when the Idea's Session still runs (#84): "Finish" leaves
 * it running, "Finish and close Sessions" stops it (ticket 366).
 */
export async function answerFinish(
  page: Page,
  answer: "Finish" | "Finish and close Sessions" = "Finish",
): Promise<void> {
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: answer, exact: true })
    .click();
}

/**
 * Shows the Session's TUI view, as the Owner does on a phone, where a Session opened from
 * a link starts in the Chat view (ticket 146). The choice is kept on the Device.
 */
export async function showTui(page: Page): Promise<void> {
  const terminal = page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "TUI" });
  await terminal.click();
  await expect(terminal).toBeChecked();
}

/**
 * Waits for the Idea sheet to have gone and what moved on the board as it closed to come to
 * rest. Loops, such as a running Session's ripple, never end, so they aren't waited for.
 */
export async function untilBoardRests(page: Page): Promise<void> {
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (each) =>
            each.timeline === document.timeline &&
            each.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY,
        )
        .map((each) => each.finished.catch(() => undefined)),
    ),
  );
}

/**
 * Waits for a page change's View Transition to finish (ticket 189): while it runs, the browser
 * draws the pages' pictures, and a touch or a raw pointer goes to neither page.
 */
export async function pageChanged(page: Page): Promise<void> {
  await page.waitForFunction(
    () => !document.documentElement.hasAttribute("data-page-move"),
  );
}
