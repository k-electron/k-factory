import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { installSetupSkill, worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 15, Tune a Workspace (`docs/storyboards/15-tune-a-workspace.md`), as
 * built: the board, with Workspace settings in its first screen. Opening the sheet holds the
 * page for one frame of 110 to 210 ms (gap 430), so the walk stops on the board until 430 is done;
 * then it goes on through the sheet (Set up its default, gap 355; Delete Workspace below the
 * first screen, gap 357), the AlertDialog and Home without the Workspace, 3 taps.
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
  budget: 0,
  steps: [
    {
      name: "The Workspace's board",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Workspace settings" },
    },
  ],
});
