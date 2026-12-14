import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

const DECISION = "Which screens does the tour show?";

/**
 * The walk of Storyboard 8, Branch off a decision (`docs/storyboards/08-branch-off-a-decision.md`):
 * the parent's sheet, its outline Add decision under Progress in the first screen; the New
 * decision Dialog, where the Owner types the decision (no tap) and adds it; the child's row in
 * the parent's Children (ticket 255); its sheet, Start Session its one default (ticket 367); and
 * its first Session. Three taps to add, five into its Session.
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
  budget: 5,
  steps: [
    {
      name: "The parent on the board",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Onboarding tour" },
    },
    {
      name: "The parent's sheet, its Progress",
      shows: { role: "heading", name: "Onboarding tour", level: 2 },
      // Storyboard 6's first Route; this Intent's action is the outline Add decision.
      primary: { role: "button", name: "Move to Wayfind" },
      next: { role: "button", name: "Add decision" },
    },
    {
      name: "New decision",
      shows: { role: "heading", name: "New decision", level: 2 },
      primary: { role: "button", name: "Add decision" },
      types: { into: { role: "textbox", name: "Decision" }, text: DECISION },
    },
    {
      name: "The new child in the parent's Children",
      // The parent's next step waits on its children, so no Route is default (Storyboard 6).
      shows: { role: "list", name: "Children" },
      primary: null,
      next: { role: "button", name: `${DECISION} Decide` },
    },
    {
      name: "The child's sheet, start its Session",
      shows: { role: "heading", name: DECISION, level: 2 },
      primary: { role: "button", name: "Start Session" },
    },
    {
      name: "The child's first Session",
      shows: { role: "group", name: "Extra keys" },
      primary: null,
    },
  ],
});
