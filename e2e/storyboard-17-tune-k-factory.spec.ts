import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 17, Tune k-factory (`docs/storyboards/17-tune-k-factory.md`), as built:
 * Home's Settings, Appearance three screens down the one page (gap 359), and Dark, which turns the
 * page in one cross-fade.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 17,
  slug: "tune-k-factory",
  lands: "/",
  setup: async (h) => {
    const world = worldOf(h);
    await world.idea(await world.workspace("alpha"), "Offline drafts");
    await world.workspace("beta");
  },
  budget: 2,
  steps: [
    {
      name: "Home",
      shows: { role: "heading", name: "k-factory", level: 1 },
      primary: { role: "button", name: "Workspace" },
      next: { role: "button", name: "Settings" },
    },
    {
      name: "Settings, the k-factory part",
      shows: { role: "list", name: "Stages" },
      primary: null,
      next: { role: "radio", name: "Dark" },
      belowFirstScreen: 359,
    },
    {
      name: "Dark",
      shows: { role: "region", name: "Appearance" },
      primary: null,
    },
  ],
});
