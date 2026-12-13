import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { installSetupSkill, worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 15, Tune a Workspace (`docs/storyboards/15-tune-a-workspace.md`), as
 * built: the board, with Workspace settings in its first screen; the sheet, titled with the
 * Workspace's name, with Set up its one default (gap 355) and Delete Workspace in its first screen,
 * since it lists only the Overrides (ticket 357); the AlertDialog, whose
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
      // Its title is the Workspace's name (ticket 357).
      shows: { role: "dialog", name: "alpha" },
      // Not now was said, so the sheet offers Set up, a default Button (gap 355).
      primary: { role: "button", name: "Set up" },
      // Only the Overrides above it, none here (ticket 357).
      next: { role: "button", name: "Delete Workspace" },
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
