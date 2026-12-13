import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

const THOUGHT = "Stream the export";

/**
 * The walk of Storyboard 10, Capture an Idea (`docs/storyboards/10-capture-an-idea.md`), as
 * built: from Home, whose one default is `+ Workspace` (gap 260), the card `alpha`; on its board,
 * the field `New Idea`, the thought typed (no tap), and `Add Idea`; the chip in the Idea queue.
 * Three taps from Home.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 10,
  slug: "capture-an-idea",
  lands: "/",
  setup: async (h) => {
    const world = worldOf(h);
    const alpha = await world.workspace("alpha");
    const beta = await world.workspace("beta");
    await world.idea(alpha, "Offline drafts");
    await world.idea(alpha, "Keyboard shortcuts");
    await world.idea(beta, "Price alerts");
  },
  budget: 3,
  steps: [
    {
      name: "Pick the Workspace on Home",
      shows: { role: "button", name: "beta" },
      primary: { role: "button", name: "Workspace" },
      next: { role: "button", name: "alpha" },
    },
    {
      name: "The board, its Idea queue",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "textbox", name: "New Idea" },
    },
    {
      name: "Type the title and add it",
      shows: { role: "region", name: "Idea queue" },
      primary: { role: "button", name: "Add Idea" },
      types: { into: { role: "textbox", name: "New Idea" }, text: THOUGHT },
    },
    {
      name: "The Idea in its queue",
      shows: { role: "button", name: THOUGHT },
      primary: { role: "button", name: "Add Idea" },
    },
  ],
});
