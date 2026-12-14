import { walkStoryboard } from "./storyboard.ts";

/**
 * The walk of Storyboard 18, Look over the design language
 * (`docs/storyboards/18-look-over-the-design-language.md`), as built: from Home, through
 * Settings and its k-factory tab, to the Design page and one of its sections, in four taps.
 */
walkStoryboard({
  intent: 18,
  slug: "look-over-the-design-language",
  lands: "/",
  // The Owner has a Workspace: an empty Home is Intent 14's first step, not this one's.
  setup: async (h) => {
    await h.api("POST", "/api/workspaces", { folder: h.project });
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
      name: "Settings, picking the k-factory tab",
      shows: { role: "tablist", name: "Settings" },
      primary: null,
      next: { role: "tab", name: "k-factory" },
    },
    {
      name: "The k-factory tab",
      shows: { role: "region", name: "Design" },
      primary: null,
      next: { role: "button", name: "Show the design language" },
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
