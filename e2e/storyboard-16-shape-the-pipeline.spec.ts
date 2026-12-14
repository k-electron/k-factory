import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

const PROMPT = { role: "textbox", name: "Prompt" } as const;

/**
 * The walk of Storyboard 16, Shape the Pipeline (`docs/storyboards/16-shape-the-pipeline.md`):
 * Home's Settings on its Pipeline tab (ticket 359), Grill's row in the first screen (an iPhone's
 * first screen holds six of the 14 rows under the tabs), its editor, the Prompt edited (no tap),
 * which saves on its own, and Close, back to the list, where nothing is a default Button. Four
 * taps.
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
      name: "Settings, the Pipeline tab",
      shows: { role: "list", name: "Stages" },
      primary: null,
      next: { role: "link", name: "Grill Continue · Model: opus" },
    },
    {
      name: "A Stage's editor",
      shows: { role: "heading", name: "Grill", level: 2 },
      primary: null,
      next: PROMPT,
    },
    {
      name: "The Prompt edited",
      shows: PROMPT,
      primary: null,
      types: {
        into: PROMPT,
        text: "Grill me on {title}, one question at a time",
      },
      next: { role: "button", name: "Close" },
    },
    {
      name: "Settings again, with the change",
      shows: { role: "list", name: "Stages" },
      primary: null,
    },
  ],
});
