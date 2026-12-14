import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "@playwright/test";
import { editIssue } from "../test/fixtures/fake-repo.ts";
import { walkStoryboard } from "./storyboard.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * The walk of Storyboard 13, Settle with GitHub (`docs/storyboards/13-settle-with-github.md`), as
 * built: on the board, the chip whose notes edit GitHub overruled (described "A change wasn't
 * applied"); its sheet, whose first Route stays its default while the note and its `Dismiss` sit
 * in the first screen, right under the Session row's place (ticket 454). One tap to the note. `Dismiss` takes the note away at once,
 * moving what is under it up, a layout shift (gap 363 folds it away), so the walk stops at the
 * sheet until 363 is done.
 */
test.describe.configure({ timeout: 90_000 });

walkStoryboard({
  intent: 13,
  slug: "settle-with-github",
  lands: async (h) => `/w/${(await h.state()).workspaces[0]?.id}`,
  setup: async (h) => {
    const world = worldOf(h);
    const alpha = await world.workspace("alpha");
    const dark = await world.idea(alpha, "Dark mode");
    await world.move(dark, "Spec", "Grill");
    await world.synced();
    await world.sessionOf(dark);
    const issue = Number(
      (await h.state()).ideas.find((each) => each.id === dark)?.issue?.slice(1),
    );
    // Nothing on its way to GitHub first: a sync still reading when the notes change queues
    // its own write of them, which would run once GitHub is back, before the sync below reads,
    // and leave nothing to settle.
    await h.api("POST", `/api/workspaces/${alpha}/sync`);
    // GitHub out of reach while the board's notes change, and the Issue's body meanwhile.
    writeFileSync(join(h.project, "gh-silent"), "");
    await h.api("PATCH", `/api/ideas/${dark}`, { notes: "Follow the system setting" });
    editIssue(h.project, issue, (each) => {
      each.body = "## Spec";
    });
    await h.api("POST", `/api/workspaces/${alpha}/sync`);
    rmSync(join(h.project, "gh-silent"), { force: true });
    await h.api("POST", `/api/workspaces/${alpha}/sync`);
  },
  budget: 1,
  steps: [
    {
      name: "See that something wasn't applied",
      shows: { role: "heading", name: "alpha", level: 1 },
      primary: { role: "button", name: "Add Idea" },
      next: { role: "button", name: "Dark mode" },
    },
    {
      name: "Read what wasn't applied, and settle it",
      shows: { role: "heading", name: "Dark mode", level: 2 },
      primary: { role: "button", name: "Move to Tickets" },
      next: { role: "button", name: "Dismiss" },
    },
  ],
});
