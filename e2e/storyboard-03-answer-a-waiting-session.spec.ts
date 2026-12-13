import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { alphaAndBeta } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 3, Answer a Waiting Session
 * (`docs/storyboards/03-answer-a-waiting-session.md`), as built: from Home, where alpha's card
 * says "1 Waiting", through alpha's board, which opens on the Waiting chip's Grill tab (ticket
 * 452), the chip's sheet and its Open terminal below the first screen, to the Reading view's
 * Answer in terminal and the key row's Enter on the recommended first option. Five taps where
 * the Storyboard as designed has three.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 3,
  slug: "answer-a-waiting-session",
  lands: "/",
  setup: async (h) => {
    await alphaAndBeta(h);
  },
  budget: 5,
  steps: [
    {
      name: "Home",
      shows: { role: "heading", name: "k-factory", level: 1 },
      primary: { role: "button", name: "Workspace" },
      next: { role: "button", name: "alpha" },
    },
    {
      name: "alpha's board",
      // It opens on Grill, whose tab says "1 Waiting", at the Waiting chip (ticket 452).
      shows: { role: "button", name: "Share sheet" },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Share sheet" },
    },
    {
      name: "The Idea's sheet",
      shows: { role: "heading", name: "Share sheet", level: 2 },
      primary: { role: "button", name: "Move to Spec" },
      next: { role: "button", name: "Open terminal" },
      belowFirstScreen: 179,
    },
    {
      name: "The question",
      shows: { role: "button", name: "Answer in terminal" },
      // While Waiting, Answer in terminal is the default and Send steps back.
      primary: { role: "button", name: "Answer in terminal" },
    },
    {
      name: "The dialog in the terminal",
      shows: { role: "group", name: "Extra keys" },
      primary: null,
      next: { role: "button", name: "Enter" },
      // The key row is cut at the right on a 390 px phone; on the Pixel 7 it fits (gap 262).
      belowFirstScreen: 262,
      belowFirstScreenUnder: 412,
    },
    {
      name: "Running again",
      shows: { role: "heading", name: "Share sheet", level: 1 },
      primary: null,
    },
  ],
});
