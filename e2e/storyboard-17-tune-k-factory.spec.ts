import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 17, Tune k-factory (`docs/storyboards/17-tune-k-factory.md`): Home's
 * Settings, opening on the Pipeline tab the first time; the k-factory tab, with Appearance in its
 * first screen (ticket 359); and Dark, which turns the page in one cross-fade. Three taps.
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
  budget: 3,
  steps: [
    {
      name: "Home",
      shows: { role: "heading", name: "k-factory", level: 1 },
      primary: { role: "button", name: "Workspace" },
      next: { role: "button", name: "Settings" },
    },
    {
      name: "Settings, picking the k-factory tab",
      shows: { role: "tablist", name: "Settings" },
      primary: null,
      next: { role: "tab", name: "k-factory" },
    },
    {
      name: "The k-factory tab",
      shows: { role: "region", name: "Appearance" },
      primary: null,
      next: { role: "radio", name: "Dark" },
    },
    {
      name: "Dark",
      shows: { role: "region", name: "Appearance" },
      primary: null,
    },
  ],
});
