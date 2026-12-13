import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { alphaAndBeta } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 1, Catch up (`docs/storyboards/01-catch-up.md`), as built: alpha's
 * card says "1 Waiting" and its board opens on the Waiting chip's Flow (ticket 452), so the
 * Owner opens alpha, goes back and opens beta: three taps where the Storyboard as designed has
 * none.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 1,
  slug: "catch-up",
  lands: "/",
  setup: async (h) => {
    await alphaAndBeta(h);
  },
  budget: 3,
  steps: [
    {
      name: "Home",
      shows: { role: "heading", name: "k-factory", level: 1 },
      // The TopBar's `+ Workspace`, Home's one filled control, for its rarest job (gap 260).
      primary: { role: "button", name: "Workspace" },
      next: { role: "button", name: "alpha" },
    },
    {
      name: "alpha's board",
      // It opens on Grill, the tab that says "1 Waiting", so the Waiting chip is in the first
      // screen (ticket 452), though Wayfinder moved last.
      shows: { role: "button", name: "Share sheet" },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Back" },
    },
    {
      name: "Home again",
      shows: { role: "heading", name: "k-factory", level: 1 },
      primary: { role: "button", name: "Workspace" },
      next: { role: "button", name: "beta" },
    },
    {
      name: "beta's board",
      shows: { role: "heading", name: "beta", level: 1 },
      primary: { role: "button", name: "Add Idea" },
    },
  ],
});
