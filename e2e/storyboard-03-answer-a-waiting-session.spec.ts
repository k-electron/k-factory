import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { alphaAndBeta } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 3, Answer a Waiting Session
 * (`docs/storyboards/03-answer-a-waiting-session.md`), as built: from Home, whose top Needs-you
 * row is the Waiting Session, its Answer Home's one default (ticket 471), into the Terminal view
 * at the dialog (ADR 0035), and the key row's Enter on the recommended first option. Two taps;
 * the Storyboard as designed lands Answer in the Reading view at the question first (gap 178).
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 3,
  slug: "answer-a-waiting-session",
  lands: "/",
  setup: async (h) => {
    await alphaAndBeta(h);
  },
  budget: 2,
  steps: [
    {
      name: "Home",
      // The Waiting Session's row tops the Needs-you list over the cards (ticket 471).
      shows: { role: "heading", name: "Needs you", level: 2 },
      primary: { role: "button", name: "Answer" },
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
