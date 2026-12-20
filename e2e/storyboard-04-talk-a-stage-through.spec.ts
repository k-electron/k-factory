import { expect, test } from "@playwright/test";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 4, Talk a Stage through (`docs/storyboards/04-talk-a-stage-through.md`),
 * as built, from a Grill Session's Chat view whose turn ends on questions in plain text: a
 * plain turn (the field, then Send: 2 taps), a turn Claude Code answers with a dialog (Answer in
 * TUI, Enter on the recommended first option, then Chat again: 3), and the way out, Up
 * (labelled Back, gap 262) to the Idea's sheet over its board, where Grill forks: Spec picked
 * (#896), then the one Button into Spec's Session, its Prompt typed in the TUI view: eight taps,
 * the sheet holding still as the Move leaves it (#419, PR 420; #647).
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
      shows: { role: "button", name: "Answer in TUI" },
      // While Waiting, Answer in TUI is the default and Send steps back.
      primary: { role: "button", name: "Answer in TUI" },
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
      next: { role: "radio", name: "Chat" },
    },
    {
      name: "Back in the conversation",
      shows: { role: "region", name: "Chat view" },
      primary: { role: "button", name: "Send" },
      // Up, its arrow still labelled Back (gap 262).
      next: { role: "button", name: "Up" },
    },
    {
      name: "The Idea's sheet",
      shows: { role: "heading", name: "Share sheet", level: 2 },
      // Claude Code has handed the turn back, and Grill forks: the fork's one Button is the
      // sheet's default, waiting on a pick (#896).
      primary: { role: "button", name: "Pick a way" },
      next: { role: "radio", name: "Move to Spec" },
    },
    {
      name: "Spec picked",
      shows: { role: "radio", name: "Move to Spec" },
      primary: { role: "button", name: "Move to Spec" },
    },
    {
      // In the TUI view, where Spec's Prompt is typed: the key row's Enter sends it.
      name: "Spec's Session",
      shows: { role: "group", name: "Extra keys" },
      primary: null,
    },
  ],
});
