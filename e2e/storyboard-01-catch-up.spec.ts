import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { alphaAndBeta } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 1, Catch up (`docs/storyboards/01-catch-up.md`), as built: Home says
 * nothing about the Session Waiting in alpha, so the Owner opens alpha, finds the Waiting chip's
 * Flow by its tab, goes back and opens beta: four taps where the Storyboard as designed has none.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 1,
  slug: "catch-up",
  lands: "/",
  setup: async (h) => {
    await alphaAndBeta(h);
  },
  budget: 4,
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
      shows: { role: "heading", name: "alpha", level: 1 },
      // It opens on Wayfinder, the Flow that moved last; no tab says Grill waits (gap 172).
      primary: { role: "button", name: "Add Idea" },
      next: { role: "tab", name: "Grill 3" },
    },
    {
      name: "The Waiting chip",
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
