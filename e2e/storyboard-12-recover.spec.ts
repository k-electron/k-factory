import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { gitEnv } from "../src/server/git-env.ts";
import { eventually, type Harness, pause } from "../test/harness.ts";
import { type StoryboardStep, walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walks of Storyboard 12, Recover (`docs/storyboards/12-recover.md`), as designed (ticket
 * 362): from the board, the chip of an Idea whose Session was Closed, its sheet, where `Recover`
 * sits at the foot, the pane, the conversation and Carry on, 4 taps. A fork saves the folder's
 * unsaved work, which leads the pane, 3 taps.
 */
test.describe.configure({ timeout: 90_000 });

/** An Idea at Grill whose Session ran in one conversation and was Closed. */
async function closedAtGrill(h: Harness): Promise<void> {
  const world = worldOf(h);
  const sharing = await world.idea(await world.workspace("alpha"), "Share sheet");
  await world.move(sharing, "Grill", "Grill");
  await world.synced();
  const session = await world.sessionOf(sharing);
  await eventually(async () =>
    expect((await h.tmux.reported(session))?.conversation).toBeTruthy(),
  );
  await pause(500); // k-factory's poll keeps what was reported
  await h.api("DELETE", `/api/sessions/${session}`);
}

const lands = async (h: Harness) => `/w/${(await h.state()).workspaces[0]?.id}`;

const toTheSheet: StoryboardStep[] = [
  {
    name: "The Idea on the board",
    shows: { role: "heading", name: "alpha", level: 1 },
    primary: { role: "button", name: "Add Idea" },
    next: { role: "button", name: "Share sheet" },
  },
  {
    name: "The Idea's sheet",
    shows: { role: "heading", name: "Share sheet", level: 2 },
    // Grill forks: its one Button is the default, waiting on a pick (#896).
    primary: { role: "button", name: "Pick a way" },
    next: { role: "button", name: "Recover" },
    belowFirstScreen: 263,
  },
];

walkStoryboard({
  intent: 12,
  slug: "recover",
  lands,
  setup: closedAtGrill,
  budget: 4,
  steps: [
    ...toTheSheet,
    {
      // A folder with nothing unsaved: the conversations lead, rows to go into, and no default.
      name: "Recover",
      shows: { role: "region", name: "Conversations" },
      primary: null,
      // A row is named by when it was seen, too, which a walk can't know.
      next: { role: "link", name: /^Grill · opus/ },
    },
    {
      name: "The conversation",
      shows: { role: "region", name: "Chat view" },
      primary: { role: "button", name: "Carry on" },
    },
    {
      // In the TUI view, where the Prompt is typed: sending it is one more tap, uncounted.
      name: "Carried on, its Prompt typed",
      shows: { role: "group", name: "Extra keys" },
      primary: null,
    },
  ],
});

walkStoryboard({
  intent: 12,
  slug: "recover",
  way: "Save to a branch",
  lands,
  setup: async (h) => {
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: h.project, env: gitEnv() });
    git("init", "-q", "-b", "main");
    git("config", "user.name", "Test Owner");
    git("config", "user.email", "owner@example.invalid");
    // The stand-in GitHub keeps its Issues in the folder.
    writeFileSync(join(h.project, ".gitignore"), ".fake-github.json*\n");
    writeFileSync(join(h.project, "notes.md"), "first\n");
    git("add", ".");
    git("commit", "-q", "-m", "Start");
    await closedAtGrill(h);
    // The Idea's Sessions work in its own worktree (ticket 655).
    const name = (await h.state()).ideas[0]?.worktree ?? "";
    writeFileSync(
      join(h.project, ".claude", "worktrees", name, "notes.md"),
      "first\nsecond\n",
    );
  },
  budget: 3,
  steps: [
    ...toTheSheet,
    {
      name: "Recover, with unsaved work",
      shows: { role: "region", name: "Unsaved work" },
      primary: { role: "button", name: "Save to a branch" },
    },
    {
      // The line naming the rescue branch, in the Button's place.
      name: "Saved to a branch",
      shows: { role: "status", name: "", text: /^Saved to rescue\// },
      primary: null,
    },
  ],
});
