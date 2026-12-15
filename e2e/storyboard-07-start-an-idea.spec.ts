import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 7, Start an Idea on a Flow (`docs/storyboards/07-start-an-idea.md`), as
 * built: from the board, the queued Idea opens its sheet, whose Flow picker shows Grill and whose
 * `Start Grill` is its default. Start opens the first Session in the Terminal view, its Prompt
 * typed in: 2 taps, the sheet holding still as the page leaves it (#419, PR 420; #647). The way
 * back's glide is held by chip-glides-back-phone (ticket 365).
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 7,
  slug: "start-an-idea",
  lands: async (h) => `/w/${(await h.state()).workspaces[0]?.id}`,
  setup: async (h) => {
    const world = worldOf(h);
    await world.idea(await world.workspace("alpha"), "Offline drafts");
    await world.synced();
  },
  budget: 2,
  steps: [
    {
      name: "The Idea in the Idea queue",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Offline drafts" },
    },
    {
      name: "Its sheet: pick the Flow, start it",
      shows: { role: "combobox", name: "Flow" },
      primary: { role: "button", name: "Start Grill" },
    },
    {
      // In the Terminal view, where the Prompt is typed: the key row's Enter sends it.
      name: "Its first Session",
      shows: { role: "group", name: "Extra keys" },
      primary: null,
    },
  ],
});
