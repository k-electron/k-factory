import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { alphaAndBeta } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 3, Answer a Waiting Session
 * (`docs/storyboards/03-answer-a-waiting-session.md`), as built: from Home, whose top Needs-you
 * row is the Waiting Session, its Answer Home's one default (ticket 471), into the Chat view at
 * the question (ticket 178), whose notice's Answer in TUI opens the dialog (ADR 0035), and
 * the key row's Enter on the recommended first option. Three taps, as designed.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 3,
  slug: "answer-a-waiting-session",
  lands: "/",
  setup: async (h) => {
    await alphaAndBeta(h);
  },
  budget: 3,
  steps: [
    {
      name: "Home",
      // The Waiting Session's row tops the Needs-you list over the cards (ticket 471).
      shows: { role: "heading", name: "Needs you", level: 2 },
      // Answer only goes elsewhere, so it is outline; Home has no default with nothing to fix (#853).
      primary: null,
      next: { role: "button", name: "Answer" },
    },
    {
      name: "The question in the Chat view",
      shows: { role: "region", name: "Chat view" },
      primary: { role: "button", name: "Answer in TUI" },
    },
    {
      name: "The dialog in the terminal",
      shows: { role: "group", name: "Extra keys" },
      primary: null,
      next: { role: "button", name: "Enter" },
    },
    {
      name: "Running again",
      shows: { role: "heading", name: "Share sheet", level: 1 },
      primary: null,
    },
  ],
});
