import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

const DECISION = "Which screens does the tour show?";

/**
 * The walk of Storyboard 8, Branch off a decision (`docs/storyboards/08-branch-off-a-decision.md`),
 * as built: the parent's sheet, its always-open Add a decision form below the first screen (gap
 * 255), and the child added, with nothing where the Owner typed showing it and no default left
 * in the sheet. Two taps to add. Following the child starts with Close, which has scrolled away
 * above the first screen (gap 255) and shifts layout as the sheet empties while it slides away
 * (gap 191), so the walk stops at the added child until 191 is done.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 8,
  slug: "branch-off-a-decision",
  lands: async (h) => `/w/${(await h.state()).workspaces[0]?.id}`,
  setup: async (h) => {
    const world = worldOf(h);
    const tour = await world.idea(await world.workspace("alpha"), "Onboarding tour");
    await world.move(tour, "Chart", "Wayfinder");
    await world.synced();
    await world.sessionOf(tour);
  },
  budget: 2,
  steps: [
    {
      name: "The parent on the board",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Onboarding tour" },
    },
    {
      name: "The parent's sheet, New decision",
      shows: { role: "heading", name: "Onboarding tour", level: 2 },
      // Storyboard 6's first Route; this Intent's action is the form's outline Button.
      primary: { role: "button", name: "Move to Wayfind" },
      types: { into: { role: "textbox", name: "Decision" }, text: DECISION },
      next: { role: "button", name: "Add decision" },
      belowFirstScreen: 255,
    },
    {
      name: "The new child, not shown in the parent",
      // The field clears where it was typed in, and nothing there shows the child; at the
      // sheet's top, out of sight, "1 child is still open" and every Route turned outline.
      shows: { role: "textbox", name: "Decision" },
      primary: null,
    },
  ],
});
