import { test } from "@playwright/test";
import type { Harness } from "../test/harness.ts";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 11, Step in on a Session (`docs/storyboards/11-step-in-on-a-session.md`),
 * as built, on the one fork of its way through that holds to it today. Redirect it: the Compose
 * field, a one-line redirect typed (no tap), Send; two taps. A redirect that wraps moves the page
 * on Send as the field gives its height back (gap 428), so the walk sends one line until 428 is
 * done. Carry on waits on gap 427 (Send stays a second default beside Carry on), and Close it, the
 * main line, on gap 422 (Up to the Idea's sheet takes one long frame now and then).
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
      types: { into: message, text: "Stream the rows first" },
      next: { role: "button", name: "Send" },
    },
    {
      name: "Redirected",
      shows: { role: "region", name: "Reading view" },
      primary: { role: "button", name: "Send" },
    },
  ],
});
