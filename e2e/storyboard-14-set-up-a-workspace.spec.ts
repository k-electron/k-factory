import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { installSetupSkill, worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 14, Set up a Workspace (`docs/storyboards/14-set-up-a-workspace.md`), as
 * built: Home's `+ Workspace` (gap 260), the New Workspace Dialog, and the folder gamma, where
 * `Create Workspace` still names no folder (gap 261). Two taps. Create lands on a board that holds
 * two default Buttons, the offer's Set up and Add Idea (gap 355), so the walk stops in the Dialog
 * until 355 is done; then it goes on through Create, Set up and ↵, 5 taps.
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
  budget: 2,
  steps: [
    {
      name: "Home",
      shows: { role: "button", name: "alpha" },
      primary: { role: "button", name: "Workspace" },
    },
    {
      name: "New Workspace, picking the folder",
      shows: { role: "dialog", name: "New Workspace" },
      primary: { role: "button", name: "Create Workspace" },
      next: { role: "button", name: "gamma" },
    },
    {
      name: "New Workspace, in gamma",
      // The folder's name, the Breadcrumb's last crumb; Create still names no folder (gap 261).
      shows: { role: "link", name: "gamma" },
      primary: { role: "button", name: "Create Workspace" },
    },
  ],
});
