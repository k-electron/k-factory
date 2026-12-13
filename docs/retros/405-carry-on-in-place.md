# Retro: issue 405, Carry on from a Session's page takes the old Session's place (this PR)

**Went well**

- The fix used the route module's existing pieces. Ticket 401 had already given Up a way to back
  out of a place's own steps before putting something in its place; that became `replacePlace`,
  which Up and Carry on both call, and it keeps the page change's direction and the Idea's
  name on the title.
- The Red test held the whole path from the acceptance line (open from the sheet, stop, Carry on
  from the page, Up, Back) and failed on the extra history entry.

**Went badly**

- Nothing much. The lint fix (a `return` of a void call) landed after the e2e run, so the run
  was repeated on the pushed build.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: no hard violations. Judgement call kept: `openWithPromptTyped(id, undefined, true)`
  is a flag argument with a gap before it. Only Carry on passes it, and an options object for one
  caller would add more than it saves.
- Spec: the acceptance line is covered. Carry on from the sheet's History still opens forward,
  which carry-on-phone's History test still checks.

**UX drift:** none; design language §3.1 now says where Carry on from a Session's page lands in
history.

**Way through:** no tap added or taken; Back after Up from a carried-on Session closes the sheet
onto the board, one step, where it used to pass the closed Session's page first.

**Did the docs drift?** The guide's Intervene page says the new page takes the old one's place.
The branch and worktree go with the merge.

**Change**

- When a ticket adds a way to replace history, check that every existing place that should
  replace rather than push uses it. A search for `navigate(` among a page's own controls would
  have found this one at ticket 400.
