import { test } from "@playwright/test";
import { startWork } from "./session.ts";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 2, Watch a Session work (`docs/storyboards/02-watch-a-session.md`), as
 * built: from the board, the chip of a Session at work on a turn opens its sheet, which leads with
 * the Session's row (ticket 454); its Open Session, the sheet's default while Claude Code works
 * (#354), opens the Session's Reading view, a phone's first. Two taps.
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
    await startWork(h, await world.sessionOf(exporting));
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
      // While Claude Code works, the Session row's Open Session is the sheet's default and the
      // first Route steps back (#354); the row leads the sheet, with its latest reply (ticket 454).
      primary: { role: "button", name: "Open Session" },
    },
    {
      name: "The Reading view",
      shows: { role: "heading", name: "Export to CSV", level: 1 },
      // Send, off until there is text: watching takes no tap.
      primary: { role: "button", name: "Send" },
    },
  ],
});
