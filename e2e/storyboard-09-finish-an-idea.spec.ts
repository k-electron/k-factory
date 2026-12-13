import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 9, Finish an Idea (`docs/storyboards/09-finish-an-idea.md`), as built:
 * the chip at Retro on Small, its sheet's `Finish`, and the AlertDialog for its running Session,
 * whose `Finish` is its default: two taps to it. Its Finish, the third tap, leaves the sheet open
 * on Done, shorter, its top edge dropping, a layout shift (gap 191; gap 366 closes the sheet
 * instead), so the walk stops at the AlertDialog until those are done.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 9,
  slug: "finish-an-idea",
  lands: async (h) => `/w/${(await h.state()).workspaces[0]?.id}`,
  setup: async (h) => {
    const world = worldOf(h);
    const history = await world.idea(await world.workspace("alpha"), "Price history");
    await world.move(history, "Retro", "Small");
    await world.synced();
    await world.sessionOf(history);
  },
  budget: 2,
  steps: [
    {
      name: "The Idea on the board",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Price history" },
    },
    {
      name: "The sheet, Finish",
      shows: { role: "heading", name: "Price history", level: 2 },
      primary: { role: "button", name: "Finish" },
    },
    {
      name: "Sessions still running",
      shows: { role: "alertdialog", name: "Finish Price history?" },
      primary: { role: "button", name: "Finish" },
    },
  ],
});
