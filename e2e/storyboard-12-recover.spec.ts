import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 12, Recover (`docs/storyboards/12-recover.md`), as built: from the board,
 * the chip of an Idea whose Session was Closed, and its sheet, where `Recover` sits at the foot
 * (the Session page reaches it too, ticket 263; that fork comes with ticket 362). One tap. The
 * pane's conversation rows are named by when they were seen, which a walk can't match, so the
 * walk stops at the sheet until ticket 362 reworks the pane; then it goes on through the pane,
 * the conversation and Carry on.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 12,
  slug: "recover",
  lands: async (h) => `/w/${(await h.state()).workspaces[0]?.id}`,
  setup: async (h) => {
    const world = worldOf(h);
    const sharing = await world.idea(await world.workspace("alpha"), "Share sheet");
    await world.move(sharing, "Grill", "Grill");
    await world.synced();
    const session = await world.sessionOf(sharing);
    await h.api("DELETE", `/api/sessions/${session}`);
  },
  budget: 1,
  steps: [
    {
      name: "The Idea on the board",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Share sheet" },
    },
    {
      name: "The Idea's sheet",
      shows: { role: "heading", name: "Share sheet", level: 2 },
      primary: { role: "button", name: "Move to Spec" },
      next: { role: "button", name: "Recover" },
      belowFirstScreen: 263,
    },
  ],
});
