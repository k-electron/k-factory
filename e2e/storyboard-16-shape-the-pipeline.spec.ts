import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

const PROMPT = { role: "textbox", name: "Prompt" } as const;

/**
 * The walk of Storyboard 16, Shape the Pipeline (`docs/storyboards/16-shape-the-pipeline.md`), as
 * built: Home's Settings, the Stages' list, Review's row below the first screen (gap 359), its
 * editor, and the Prompt edited (no tap), which saves on its own. Three taps. Close, the fourth,
 * returns to the list scrolled to Review, where New Stage's `Add Stage`, a default Button, sits
 * whole in a Pixel 7's first screen and cut at a 390 px phone's edge (gap 359), so the walk ends
 * in the editor until 359 is done.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 16,
  slug: "shape-the-pipeline",
  lands: "/",
  setup: async (h) => {
    const world = worldOf(h);
    await world.idea(await world.workspace("alpha"), "Offline drafts");
    await world.workspace("beta");
  },
  budget: 3,
  steps: [
    {
      name: "Home",
      shows: { role: "heading", name: "k-factory", level: 1 },
      primary: { role: "button", name: "Workspace" },
      next: { role: "button", name: "Settings" },
    },
    {
      name: "Settings, the Stages",
      shows: { role: "list", name: "Stages" },
      primary: null,
      next: { role: "link", name: "Review Continue · Model: opus" },
      belowFirstScreen: 359,
    },
    {
      name: "A Stage's editor",
      shows: { role: "heading", name: "Review", level: 2 },
      primary: null,
      next: PROMPT,
    },
    {
      name: "The Prompt edited",
      shows: PROMPT,
      primary: null,
      types: { into: PROMPT, text: "/code-review the pull request for {title} {issue}" },
    },
  ],
});
