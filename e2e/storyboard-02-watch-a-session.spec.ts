import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 2, Watch a Session work (`docs/storyboards/02-watch-a-session.md`), as
 * built: from the board, the running chip opens its sheet, whose Session sits in History below
 * the first screen (gap 179); its Open terminal opens the Session's Reading view. Two taps.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 2,
  slug: "watch-a-session",
  lands: async (h) => `/w/${(await h.state()).workspaces[0]?.id}`,
  setup: async (h) => {
    const world = worldOf(h);
    const alpha = await world.workspace("alpha");
    await world.idea(alpha, "Offline drafts");
    const exporting = await world.idea(alpha, "Export to CSV");
    await world.move(exporting, "Build", "Grill");
    await world.synced();
    await world.sessionOf(exporting);
  },
  budget: 2,
  steps: [
    {
      name: "The running chip",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Export to CSV" },
    },
    {
      name: "The Idea's sheet",
      shows: { role: "heading", name: "Export to CSV", level: 2 },
      // Move on, another Intent's action (Storyboard 6), is the sheet's default (gap 257).
      primary: { role: "button", name: "Move to Review" },
      next: { role: "button", name: "Open terminal" },
      belowFirstScreen: 179,
    },
    {
      name: "The Reading view",
      shows: { role: "heading", name: "Export to CSV", level: 1 },
      // Send, off until there is text: watching takes no tap.
      primary: { role: "button", name: "Send" },
    },
  ],
});
