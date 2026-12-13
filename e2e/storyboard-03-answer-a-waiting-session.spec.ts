import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { alphaAndBeta } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 3, Answer a Waiting Session
 * (`docs/storyboards/03-answer-a-waiting-session.md`), as built: from Home, through alpha's
 * board and its Grill tab, the chip's sheet and its Session row's Answer (ticket 454), into the
 * Terminal view and the key row's Enter on the recommended first option. Five taps where the
 * Storyboard as designed has three.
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
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "tab", name: "Grill 3" },
    },
    {
      name: "The Waiting chip",
      shows: { role: "button", name: "Share sheet" },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Share sheet" },
    },
    {
      name: "The Idea's sheet",
      shows: { role: "heading", name: "Share sheet", level: 2 },
      primary: { role: "button", name: "Move to Spec" },
      // The Session's row leads the sheet; while it is Waiting its action is Answer, into the
      // Terminal view where the dialog is (ticket 454, ADR 0035).
      next: { role: "button", name: "Answer" },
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
