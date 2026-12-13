import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

const PROMPT = { role: "textbox", name: "Prompt" } as const;

/**
 * The walk of Storyboard 16, Shape the Pipeline (`docs/storyboards/16-shape-the-pipeline.md`), as
 * built: Home's Settings, the Stages' list, Review's row below the first screen (gap 359), its
 * editor, the Prompt edited (no tap), and Close back to Settings.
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
  budget: 4,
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
      next: { role: "button", name: "Close" },
    },
    {
      name: "Settings again, with the change",
      shows: { role: "list", name: "Stages" },
      // Scrolled to Review's row, the first screen holds New Stage's Add Stage, a default (gap 359).
      primary: { role: "button", name: "Add Stage" },
    },
  ],
});
