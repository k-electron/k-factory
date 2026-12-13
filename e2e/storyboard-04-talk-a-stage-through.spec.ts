import { expect, test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 4, Talk a Stage through (`docs/storyboards/04-talk-a-stage-through.md`),
 * as built, from a Grill Session's Reading view whose turn ends on questions in plain text: a
 * plain turn (the field, then Send: 2 taps), a turn Claude Code answers with a dialog (Answer in
 * terminal, Enter on the recommended first option, then Reading again: 3), and the way out to
 * Move on (Back to the board, the chip, the Route: 3). Eight taps in all.
 */
test.describe.configure({ timeout: 90_000 });

const message = { role: "textbox", name: "Message" } as const;

walkStoryboard({
  intent: 4,
  slug: "talk-a-stage-through",
  lands: async (h) => `/s/${(await h.state()).sessions[0]?.id}`,
  setup: async (h) => {
    const world = worldOf(h);
    const alpha = await world.workspace("alpha");
    const sharing = await world.idea(alpha, "Share sheet");
    await world.move(sharing, "Grill", "Grill");
    await world.synced();
    const session = await world.sessionOf(sharing);
    await expect.poll(() => h.screen(session)).toContain("/grill-with-docs");
    // A Grill's turn ends on its questions, asked in plain text: no dialog.
    await h.send(session, "/grill-questions");
    await expect.poll(() => h.screen(session)).toContain("> ");
  },
  budget: 8,
  steps: [
    {
      name: "The questions in plain text",
      shows: { role: "heading", name: "Share sheet", level: 1 },
      primary: { role: "button", name: "Send" },
      next: message,
    },
    {
      name: "The reply typed",
      shows: message,
      primary: { role: "button", name: "Send" },
      // The stand-in's word for a turn that ends on a question with options, as a Grill's can.
      types: { into: message, text: "/question" },
      next: { role: "button", name: "Send" },
    },
    {
      name: "A question with options",
      shows: { role: "button", name: "Answer in terminal" },
      // While Waiting, Answer in terminal is the default and Send steps back.
      primary: { role: "button", name: "Answer in terminal" },
    },
    {
      name: "The dialog in the terminal",
      shows: { role: "group", name: "Extra keys" },
      primary: null,
      next: { role: "button", name: "Enter" },
    },
    {
      name: "Answered",
      shows: { role: "group", name: "Extra keys" },
      primary: null,
      next: { role: "radio", name: "Reading" },
    },
    {
      name: "Back in the conversation",
      shows: { role: "region", name: "Reading view" },
      primary: { role: "button", name: "Send" },
      next: { role: "button", name: "Back" },
    },
    {
      name: "The board",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Share sheet" },
    },
    {
      name: "The Idea's sheet",
      shows: { role: "heading", name: "Share sheet", level: 2 },
      primary: { role: "button", name: "Move to Spec" },
    },
    {
      name: "Moved on",
      // The Session the Move carried on, in the Terminal view where Spec's Prompt waits to be
      // sent (Storyboard 6, step 3).
      shows: { role: "group", name: "Extra keys" },
      primary: null,
    },
  ],
});
