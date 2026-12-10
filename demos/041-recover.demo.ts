import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { gitEnv } from "../src/server/git-env.ts";
import { eventually, type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, webDir } from "./lib.ts";

/**
 * #152: Recover, in the Idea sheet, lists the Idea's conversations newest first to carry on in,
 * and saves the Workspace folder's unsaved work to a rescue branch, leaving the folder as it was.
 * #153: `scripts/k-factory recover` prints the same on the Host when the page won't load.
 */
let h: Harness;
let workspaceId: string;

const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: h.project, encoding: "utf8", env: gitEnv() });

/** The Workspace folder as a git checkout with one commit and one unsaved change. */
function checkoutWithAChange(): void {
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test Owner");
  git("config", "user.email", "owner@example.invalid");
  // The stand-in GitHub keeps its Issues in the folder.
  writeFileSync(join(h.project, ".gitignore"), ".fake-github.json*\n");
  writeFileSync(join(h.project, "notes.md"), "# Dark mode\n");
  git("add", ".");
  git("commit", "-q", "-m", "Start");
  writeFileSync(
    join(h.project, "notes.md"),
    "# Dark mode\n\nFollow the system setting.\n",
  );
  writeFileSync(join(h.project, "theme.css"), ":root { color-scheme: light dark; }\n");
}

/** Moves the Idea to `stageName` without the browser, sends a line, and stops its Session. */
async function conversationAt(ideaId: string, stageName: string, line: string) {
  const stage = (await h.state()).stages.find((each) => each.name === stageName);
  const moved = await h.api<{ sessionId: string }>("POST", `/api/ideas/${ideaId}/moves`, {
    to: stage?.id,
  });
  const id = moved.body.sessionId;
  await expect.poll(() => h.screen(id)).toContain("Idea: Dark mode"); // its Prompt, typed in
  await h.send(id, line);
  await expect.poll(() => h.screen(id)).toContain(`got: ${line}`);
  // Its transcript reported, so Recover lists it as on disk.
  await eventually(async () => {
    expect((await h.tmux.reported(id))?.transcript).toBeTruthy();
  });
  await pause(500); // k-factory's poll keeps what was reported
  await h.api("DELETE", `/api/sessions/${id}`);
}

// Set up before the page opens, so the video starts on the board. A Grill conversation a minute
// old, then a Build one just now, both stopped.
test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  checkoutWithAChange();
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  workspaceId = ws.body.id;
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${workspaceId}/ideas`,
    { title: "Dark mode" },
  );
  await conversationAt(idea.body.id, "Grill", "first thoughts");
  await pause(61_000);
  await conversationAt(idea.body.id, "Build", "make it so");
});

test.afterEach(async ({ page }) => {
  // The video ends with the demo, before the server goes.
  await page.close();
  await h.close();
});

/** Opens the Idea's sheet from the board, then its Recover pane, once it has read. */
async function openRecover(page: Page) {
  await tap(page.getByRole("button", { name: "Dark mode", exact: true }));
  const sheet = page.getByRole("dialog");
  await tap(sheet.getByRole("button", { name: "Recover" }));
  await expect(sheet.getByRole("region", { name: "Unsaved work" })).toBeVisible();
  return sheet;
}

test("Recover", async ({ page }) => {
  await installOverlay(page);
  await page.goto(`${h.base}/w/${workspaceId}`);
  await expect(
    page.getByRole("button", { name: "Dark mode", exact: true }),
  ).toBeVisible();

  await chapter(page, "Recover", "Everything an Idea had, from its sheet");
  const sheet = await openRecover(page);
  const conversations = sheet.getByRole("region", { name: "Conversations" });
  const rows = conversations.getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("Build");
  await expect(rows.first()).toContainText("just now");
  await expect(rows.last()).toContainText("Grill");
  await expect(rows.last()).toContainText("1 min ago");
  await spotlight(conversations, "Every conversation it had, newest first");

  const work = sheet.getByRole("region", { name: "Unsaved work" });
  await expect(work).toContainText("notes.md");
  await expect(work).toContainText("theme.css");
  await spotlight(work.getByRole("list"), "What the folder hasn't committed");
  await tap(work.getByRole("button", { name: "Save to a branch" }));
  const saved = work.getByRole("status");
  await expect(saved).toContainText(/rescue\//);
  expect(git("branch", "--list", "rescue/*")).toMatch(/rescue\//);
  expect(git("status", "--porcelain")).toContain("notes.md");
  await spotlight(saved, "Kept on a rescue branch, and the folder is as it was");

  // Committed off screen, as the Owner would in the terminal.
  git("add", ".");
  git("commit", "-q", "-m", "Dark mode notes");
  await tap(sheet.getByRole("button", { name: "Back to the Idea" }));
  await tap(sheet.getByRole("button", { name: "Recover" }));
  await expect(work).toContainText("Nothing to save");
  await expect(work.getByRole("button", { name: "Save to a branch" })).toHaveCount(0);
  await spotlight(work, "Once it's committed, there's nothing to save");

  const grill = rows.filter({ hasText: "Grill" });
  await spotlight(grill, "Back to the Grill conversation, from a minute ago");
  await tap(grill.getByRole("button", { name: "Carry on" }));
  await expect(page).toHaveURL(/\/s\//);
  const terminal = page.locator(".xterm-rows");
  await expect(terminal).toContainText("Carry on where you stopped");
  await spotlight(
    terminal,
    "A new Session at the Idea's Stage, Build, in that conversation",
  );

  await chapter(
    page,
    "When the page won't load",
    "scripts/k-factory recover prints the same on the Host",
  );
});
