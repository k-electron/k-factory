import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { alphaAndBeta } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 1, Catch up (`docs/storyboards/01-catch-up.md`), as built: Home lists
 * the Waiting Session above the cards, its Answer Home's one default (ticket 471), and each card
 * says what moved since this Device last showed its Workspace (ticket 350), so the outcome takes
 * no tap. This walk is a first visit, so its cards say nothing moved;
 * `e2e/since-last-look-phone.spec.ts` holds the line itself.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 1,
  slug: "catch-up",
  lands: "/",
  setup: async (h) => {
    await alphaAndBeta(h);
  },
  budget: 0,
  steps: [
    {
      name: "Home",
      // The Needs-you row of the Waiting Session, over the cards (ticket 471).
      shows: { role: "heading", name: "Needs you", level: 2 },
      // The first Needs-you row's Answer, Home's one default Button (ticket 874).
      primary: { role: "button", name: "Answer" },
    },
  ],
});
