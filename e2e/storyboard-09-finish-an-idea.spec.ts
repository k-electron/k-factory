import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 9, Finish an Idea (`docs/storyboards/09-finish-an-idea.md`), as built:
 * the chip at Retro on Small, its sheet's `Finish`, the AlertDialog for its running Session,
 * whose `Finish` is its default, and the outcome: the sheet closes itself and the chip shows in
 * Small's Done fold, opened for it (ticket 366). Three taps.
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
  budget: 3,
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
    {
      name: "The outcome, the chip in Done",
      // The chip has left Small's line, so its one place on the board is the Done fold.
      shows: { role: "button", name: "Price history" },
      // The board's own default; nothing on it is default for this Intent.
      primary: { role: "button", name: "Add Idea" },
    },
  ],
});
