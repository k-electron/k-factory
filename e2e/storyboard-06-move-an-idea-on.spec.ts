import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 6, Move an Idea on (`docs/storyboards/06-move-an-idea-on.md`), as
 * built: from the board, the chip at Review opens its sheet, whose first Route, `Merged →
 * Retro`, is its default. The Route carries the Session on into the Terminal view, its Prompt
 * typed in: 2 taps, the sheet holding still as the page leaves it (#419, PR 420; #647). The way
 * back's glide is held by chip-glides-back-phone (ticket 365).
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 6,
  slug: "move-an-idea-on",
  lands: async (h) => `/w/${(await h.state()).workspaces[0]?.id}`,
  setup: async (h) => {
    const world = worldOf(h);
    const alpha = await world.workspace("alpha");
    const shortcuts = await world.idea(alpha, "Keyboard shortcuts");
    await world.move(shortcuts, "Review", "Grill");
    await world.synced();
    await world.sessionOf(shortcuts);
  },
  budget: 2,
  steps: [
    {
      name: "The chip on the board",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Keyboard shortcuts" },
    },
    {
      name: "The Idea's sheet, its Moves",
      shows: { role: "heading", name: "Keyboard shortcuts", level: 2 },
      primary: { role: "button", name: "Merged → Retro" },
    },
    {
      // In the Terminal view, where the Prompt is typed: the key row's Enter sends it.
      name: "The Session at Retro",
      shows: { role: "group", name: "Extra keys" },
      primary: null,
    },
  ],
});
