import { test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 5, Judge what an agent did (`docs/storyboards/05-judge-what-an-agent-did.md`),
 * as built: from the board, the running chip with its Tickets opens its sheet, where the verdict
 * waits on the open Tickets and the Session sits in History below the first screen (gaps 179
 * and 257); its Open terminal opens the Session's Reading view. Two taps to the whole
 * conversation, and a third, Up (labelled Back, gap 262), back to the sheet for the verdict.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 5,
  slug: "judge-what-an-agent-did",
  lands: async (h) => `/w/${(await h.state()).workspaces[0]?.id}`,
  setup: async (h) => {
    const world = worldOf(h);
    const alpha = await world.workspace("alpha");
    const exporting = await world.idea(alpha, "Export to CSV");
    await world.move(exporting, "Build", "Grill");
    await world.synced();
    // Three Tickets on its Issue: one closed, one open, one waiting on the open one.
    const issue = (await h.state()).ideas.find((each) => each.id === exporting)?.issue;
    const written = addIssue(h.project, {
      title: "Write the header row",
      state: "closed",
    });
    const streaming = addIssue(h.project, { title: "Stream large exports" });
    const button = addIssue(h.project, {
      title: "Add the Export button",
      blockedBy: [streaming],
    });
    editIssue(h.project, Number(issue?.slice(1)), (each) => {
      each.subIssues = [written, streaming, button];
    });
    await h.api("POST", `/api/workspaces/${alpha}/sync`);
    await world.sessionOf(exporting);
  },
  budget: 3,
  steps: [
    {
      name: "The Idea's chip on the board",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Export to CSV" },
    },
    {
      name: "The Idea's sheet, evidence first",
      shows: { role: "heading", name: "Export to CSV", level: 2 },
      // Two Tickets open: "2 children are still open, so the next step can wait.", and the
      // verdict, Storyboard 6's first Route, steps back to outline, so nothing is default (gap 257).
      primary: null,
      // The Session, 1.5 screens down in History, with no latest reply (gaps 179 and 257).
      next: { role: "button", name: "Open terminal" },
      belowFirstScreen: 179,
    },
    {
      name: "The Session, read in full",
      shows: { role: "heading", name: "Export to CSV", level: 1 },
      // None for this Intent; the view's own default is Send, off until there is text.
      primary: { role: "button", name: "Send" },
      // Up, its arrow still labelled Back (gap 262).
      next: { role: "button", name: "Back" },
    },
    {
      name: "Back at the sheet",
      shows: { role: "heading", name: "Export to CSV", level: 2 },
      // As at the sheet before: the verdict steps back while two Tickets are open (gap 257).
      primary: null,
    },
  ],
});
