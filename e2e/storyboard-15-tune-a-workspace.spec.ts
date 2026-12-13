import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { installSetupSkill, worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 15, Tune a Workspace (`docs/storyboards/15-tune-a-workspace.md`), as
 * built: the board, with Workspace settings in its first screen; the sheet, with no default, Set
 * up an outline Button (ticket 355), and Delete Workspace below the first screen (gap 357); the AlertDialog, whose
 * Delete Workspace is destructive, so no default; and Home without the Workspace. 3 taps.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 15,
  slug: "tune-a-workspace",
  lands: async (h) => `/w/${(await h.state()).workspaces[0]?.id}`,
  setup: async (h) => {
    installSetupSkill(h);
    const world = worldOf(h);
    const alpha = await world.workspace("alpha");
    await world.idea(alpha, "Offline drafts");
    // Not now, said on the board's offer: the sheet still offers Set up (Storyboard 14).
    await h.api("POST", `/api/workspaces/${alpha}/skills-setup/not-now`);
    await world.workspace("beta");
  },
  budget: 3,
  steps: [
    {
      name: "The Workspace's board",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Workspace settings" },
    },
    {
      name: "Workspace settings",
      shows: { role: "dialog", name: "Workspace settings" },
      // Not now was said, so the sheet offers Set up, as an outline Button: the sheet has no
      // default (ticket 355).
      primary: null,
      // 14 Stages' Overrides above it (gap 357).
      next: { role: "button", name: "Delete Workspace" },
      belowFirstScreen: 357,
    },
    {
      name: "Delete, asked",
      shows: { role: "alertdialog", name: "Delete “alpha”?" },
      // Delete Workspace is destructive, never a default (§2.3).
      primary: null,
      next: { role: "button", name: "Delete Workspace" },
    },
    {
      name: "Home, without it",
      shows: { role: "button", name: "beta" },
      primary: { role: "button", name: "Workspace" },
    },
  ],
});
