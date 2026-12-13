import { test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

const THOUGHT = "Stream the export";

/**
 * The walks of Storyboard 20, Capture an Idea from anywhere
 * (`docs/storyboards/20-capture-from-anywhere.md`), one for each way in.
 */
test.describe.configure({ timeout: 90_000 });

/**
 * From Home (ticket 432): the TopBar's Add Idea, the thought typed (no tap) and Add Idea in the
 * Dialog; the chip under the field, Home still under the Dialog. Two taps. Home's one default
 * is still `+ Workspace` until New Workspace moves under the cards (gap 260).
 */
walkStoryboard({
  intent: 20,
  slug: "capture-from-anywhere",
  way: "from Home",
  lands: "/",
  setup: async (h) => {
    const world = worldOf(h);
    const alpha = await world.workspace("alpha");
    await world.workspace("beta");
    await world.idea(alpha, "Offline drafts");
  },
  budget: 2,
  steps: [
    {
      name: "Open the capture",
      shows: { role: "heading", name: "k-factory", level: 1 },
      primary: { role: "button", name: "Workspace" },
      next: { role: "button", name: "Add Idea" },
    },
    {
      name: "Type the Idea and add it",
      shows: { role: "dialog", name: "Add an Idea" },
      primary: { role: "button", name: "Add Idea" },
      types: { into: { role: "textbox", name: "New Idea" }, text: THOUGHT },
    },
    {
      name: "Added, and ready for the next",
      shows: { role: "button", name: THOUGHT },
      primary: { role: "button", name: "Add Idea" },
    },
  ],
});

/**
 * From outside k-factory (ticket 433): the bookmark `/capture` opens Home with the Dialog up,
 * the thought typed (no tap) and Add Idea. One tap.
 */
walkStoryboard({
  intent: 20,
  slug: "capture-from-anywhere",
  way: "from the bookmark",
  lands: "/capture",
  setup: async (h) => {
    const world = worldOf(h);
    await world.workspace("alpha");
    await world.workspace("beta");
  },
  budget: 1,
  steps: [
    {
      name: "The capture over Home",
      shows: { role: "dialog", name: "Add an Idea" },
      primary: { role: "button", name: "Add Idea" },
      types: { into: { role: "textbox", name: "New Idea" }, text: THOUGHT },
    },
    {
      name: "Added, and ready for the next",
      shows: { role: "button", name: THOUGHT },
      primary: { role: "button", name: "Add Idea" },
    },
  ],
});

/**
 * From a Session page (ticket 434): More, its first row Add Idea…, the thought typed (no tap) and
 * Add Idea; the Session page stays under the Dialog. Three taps. Send is the page's one default;
 * the open menu is modal, so nothing under it is a default while it is up.
 */
walkStoryboard({
  intent: 20,
  slug: "capture-from-anywhere",
  way: "from a Session page",
  lands: async (h) => `/s/${(await h.state()).sessions[0]?.id}`,
  setup: async (h) => {
    const world = worldOf(h);
    const alpha = await world.workspace("alpha");
    await world.workspace("beta");
    const exporting = await world.idea(alpha, "Export to CSV");
    await world.move(exporting, "Build", "Grill");
    await world.synced();
    await world.sessionOf(exporting);
  },
  budget: 3,
  steps: [
    {
      name: "The Session page",
      shows: { role: "heading", name: "Export to CSV", level: 1 },
      primary: { role: "button", name: "Send" },
      next: { role: "button", name: "More" },
    },
    {
      name: "More, Add Idea… first",
      shows: { role: "menu", name: "More" },
      primary: null,
      next: { role: "menuitem", name: "Add Idea…" },
    },
    {
      name: "Type the Idea and add it",
      shows: { role: "dialog", name: "Add an Idea" },
      primary: { role: "button", name: "Add Idea" },
      types: { into: { role: "textbox", name: "New Idea" }, text: THOUGHT },
    },
    {
      name: "Added, and ready for the next",
      shows: { role: "button", name: THOUGHT },
      primary: { role: "button", name: "Add Idea" },
    },
  ],
});
