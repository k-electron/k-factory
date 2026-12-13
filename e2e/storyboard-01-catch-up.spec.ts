import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { alphaAndBeta } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 1, Catch up (`docs/storyboards/01-catch-up.md`), as built: Home lists
 * the Waiting Session above the cards, its Answer Home's one default (ticket 471), so what needs
 * the Owner takes no tap; what moved still takes a look at each board (gap 350): the Owner opens
 * alpha, which opens on the Waiting chip's Flow (ticket 452), goes back and opens beta, three
 * taps where the Storyboard as designed has none.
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
      // The Needs-you row of the Waiting Session, over the cards (ticket 471).
      shows: { role: "heading", name: "Needs you", level: 2 },
      primary: { role: "button", name: "Answer" },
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
      shows: { role: "heading", name: "Needs you", level: 2 },
      primary: { role: "button", name: "Answer" },
      next: { role: "button", name: "beta" },
    },
    {
      name: "beta's board",
      shows: { role: "heading", name: "beta", level: 1 },
      primary: { role: "button", name: "Add Idea" },
    },
  ],
});
