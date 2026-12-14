import { expect, test } from "@playwright/test";
import { eventually, type Harness } from "../test/harness.ts";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 11, Step in on a Session (`docs/storyboards/11-step-in-on-a-session.md`),
 * as built, on the one fork of its way through that holds to it today. Redirect it: the Compose
 * field, a redirect that wraps typed (no tap), Send, the field giving its height back by a glide;
 * two taps. Carry on waits on gap 427 (Send stays a second default beside Carry on), and Close it,
 * the main line, on ticket 263, which builds its steps as designed.
 */
test.describe.configure({ timeout: 90_000 });

/** "Export to CSV" at Build, its Session running; returns the Session. */
async function building(h: Harness): Promise<string> {
  const world = worldOf(h);
  const exporting = await world.idea(await world.workspace("alpha"), "Export to CSV");
  await world.move(exporting, "Build", "Grill");
  await world.synced();
  return world.sessionOf(exporting);
}

const message = { role: "textbox", name: "Message" } as const;

walkStoryboard({
  intent: 11,
  slug: "step-in-on-a-session",
  way: "Redirect it",
  lands: async (h) => `/s/${(await h.state()).sessions[0]?.id}`,
  setup: async (h) => {
    await building(h);
  },
  budget: 2,
  steps: [
    {
      name: "The Session's page, deciding",
      shows: { role: "heading", name: "Export to CSV", level: 1 },
      primary: { role: "button", name: "Send" },
      next: message,
    },
    {
      name: "The redirect typed",
      shows: message,
      primary: { role: "button", name: "Send" },
      // Two lines on a phone: the field grows a line, and gives it back on Send (ticket 428).
      types: {
        into: message,
        text: "Stream the rows first, then add the header row once the export has started writing",
      },
      next: { role: "button", name: "Send" },
    },
    {
      name: "Redirected",
      shows: { role: "region", name: "Reading view" },
      primary: { role: "button", name: "Send" },
    },
  ],
});

/**
 * Close it, the main line (ticket 263): More, then Close Session, which asks nothing, since Carry
 * on undoes it, and lands on the Idea's sheet, where Up goes. Two taps.
 */
walkStoryboard({
  intent: 11,
  slug: "step-in-on-a-session",
  way: "Close it",
  lands: async (h) => `/s/${(await h.state()).sessions[0]?.id}`,
  setup: async (h) => {
    await building(h);
  },
  budget: 2,
  steps: [
    {
      name: "The Session's page, deciding",
      shows: { role: "heading", name: "Export to CSV", level: 1 },
      primary: { role: "button", name: "Send" },
      next: { role: "button", name: "More" },
    },
    {
      name: "More, Close Session at its foot",
      shows: { role: "menu", name: "More" },
      primary: null,
      next: { role: "menuitem", name: "Close Session" },
    },
    {
      name: "Closed, on the Idea's sheet",
      shows: { role: "dialog", name: "Export to CSV" },
      // The sheet's one default is the Idea's first Route, Storyboard 6's (step 3).
      primary: { role: "button", name: "Move to Review" },
    },
  ],
});

/**
 * Carry on, from the Exited notice (ticket 427): Carry on, the page's one default Button, opens
 * a new Session in the same conversation with its Prompt typed, and the key row's Enter sends it.
 * Two taps.
 */
walkStoryboard({
  intent: 11,
  slug: "step-in-on-a-session",
  way: "Carry on",
  lands: async (h) => `/s/${(await h.state()).sessions[0]?.id}`,
  setup: async (h) => {
    const session = await building(h);
    await h.send(session, "/exit");
    await eventually(async () =>
      expect((await h.state()).sessions[0]?.ending?.kind).toBe("exited"),
    );
  },
  budget: 2,
  steps: [
    {
      name: "The Exited notice",
      shows: { role: "heading", name: "Export to CSV", level: 1 },
      primary: { role: "button", name: "Carry on" },
    },
    {
      // In the Terminal view, where the Prompt is typed: the key row's Enter sends it.
      name: "Carried on, its Prompt typed",
      shows: { role: "group", name: "Extra keys" },
      primary: null,
      next: { role: "button", name: "Enter" },
    },
    {
      name: "Carried on",
      shows: { role: "group", name: "Extra keys" },
      primary: null,
    },
  ],
});
