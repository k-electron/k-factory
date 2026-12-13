import { walkStoryboard } from "./storyboard.ts";

/**
 * The walk of Storyboard 18, Look over the design language
 * (`docs/storyboards/18-look-over-the-design-language.md`), as built: from Home, through
 * Settings, to the Design page and one of its sections, in three taps.
 */
walkStoryboard({
  intent: 18,
  slug: "look-over-the-design-language",
  lands: "/",
  // The Owner has a Workspace: an empty Home is Intent 14's first step, not this one's.
  setup: async (h) => {
    await h.api("POST", "/api/workspaces", { folder: h.project });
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
      name: "Settings",
      shows: { role: "heading", name: "Settings", level: 1 },
      primary: null,
      next: { role: "button", name: "Show the design language" },
      belowFirstScreen: 359,
    },
    {
      name: "Design",
      shows: { role: "heading", name: "Design", level: 1 },
      primary: null,
      next: { role: "link", name: "1.1 Colour roles", within: "Sections" },
    },
    {
      name: "A section",
      shows: { role: "heading", name: "1.1 Colour roles", level: 3 },
      primary: null,
    },
  ],
});
