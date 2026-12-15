import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { installSetupSkill, worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 14, Set up a Workspace (`docs/storyboards/14-set-up-a-workspace.md`), as
 * built: Home's New Workspace under the cards (ticket 260), the New Workspace Dialog, and the folder gamma, where
 * `Create Workspace` still names no folder (gap 261); Create lands on the new board, whose one
 * default is the offer's Set up (ticket 355), and Set up opens Skills setup's Session with its
 * command typed, sent by the key row's Enter. 5 taps.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 14,
  slug: "set-up-a-workspace",
  lands: "/",
  setup: async (h) => {
    installSetupSkill(h);
    const world = worldOf(h);
    await world.idea(await world.workspace("alpha"), "Offline drafts");
    await world.workspace("beta");
    // A project folder with no Workspace yet, beside alpha's and beta's.
    mkdirSync(join(h.root, "projects", "gamma"), { recursive: true });
  },
  budget: 5,
  steps: [
    {
      name: "Home",
      shows: { role: "button", name: "alpha" },
      // Home has no default Button with nothing needing the Owner; New Workspace is an outline
      // Button under the cards, in the first screen with two Workspaces (ticket 260).
      primary: null,
      next: { role: "button", name: "New Workspace" },
    },
    {
      name: "New Workspace, picking the folder",
      shows: { role: "dialog", name: "New Workspace" },
      // It opens beside the newest Workspace, in projects, and Create names it (ticket 261).
      primary: { role: "button", name: "Create “projects”" },
      next: { role: "button", name: "gamma" },
    },
    {
      name: "New Workspace, in gamma",
      // The folder's name, the Breadcrumb's last crumb; Create names it too (ticket 261).
      shows: { role: "link", name: "gamma" },
      primary: { role: "button", name: "Create “gamma”" },
    },
    {
      name: "The new board, and the offer to set up",
      shows: { role: "heading", name: "gamma", level: 1 },
      // Add Idea waits as an outline Button until the offer is answered (ticket 355).
      primary: { role: "button", name: "Set up" },
    },
    {
      name: "Skills setup's Session",
      shows: { role: "group", name: "Extra keys" },
      primary: null,
      next: { role: "button", name: "Enter" },
      // The key row is cut at the right on a 390 px phone; on the Pixel 7 it fits (gap 262).
      belowFirstScreen: 262,
      belowFirstScreenUnder: 412,
    },
    {
      name: "Skills setup runs",
      shows: { role: "heading", name: "Skills setup", level: 1 },
      primary: null,
    },
  ],
});
