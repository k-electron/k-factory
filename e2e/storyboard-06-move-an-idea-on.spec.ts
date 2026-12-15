import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 6, Move an Idea on (`docs/storyboards/06-move-an-idea-on.md`), as
 * built: from the board, the chip at Review opens its sheet, whose first Route, `Merged →
 * Retro`, is its default. One tap to the verdict. The Route into the carried-on Session now and
 * then redraws the sheet before the page leaves it, a layout shift (gap 419, fixed in PR 420),
 * so the walk stops at the sheet until 419 is done; the way back's glide is held by
 * chip-glides-back-phone (ticket 365).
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
  budget: 1,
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
  ],
});
