# Retro: ticket 287, the Storyboards for Capture and Intervene (this PR)

**Went well**

- Reusing the Session page's TopBar as Storyboard 2 designed it once (ticket 285) took a whole
  menu row away: with Up going to the Idea's sheet, More needs only Recover… and Close Session, and
  an ended Session's notice can offer Carry on rather than a second way to the Idea.
- Walking the as-built screens against the docs' pictures confirmed each as-built column: the
  queue's field and icon-only `+` at the top of the board, Recover's Save to a branch at the foot of
  the first screen, the Session page with no More.

**Went badly**

- The ticket was interrupted part-way, and the first agent's outside review lived only in its
  session: its report wasn't saved with the branch, so the review ran again from the start.
- Two Storyboards drawn side by side disagreed on a rule: Storyboard 10 said an add waits for the
  Owner once the Host is back, and Storyboard 20 said it went by itself, which ADR 0041 gives only
  to held edits (ADR 0050), never to a create. Storyboard 20 also had the Session page at an
  address the app doesn't have.

**UX drift:** none new. The as-built screens drift from the decision guide where the gaps list
(Home's filled control for its rarest job, Recover's primary below the first screen, a Not applied
note last in the sheet with Dismiss as its only action). Settling a change that wasn't applied now
offers the Owner's value back, which ADR 0014 left out; #363 records that ADR.

**Way-through drift:** none added; the Storyboards record the budgets the walk (#291) will hold:
Close a running Session 3 taps and a scroll as built, 2 as designed; Recover from a lost
conversation 5 and a scroll, 3.

**What the outside review caught:** Storyboard 13's step 1 didn't say why Add Idea doesn't look
primary beside the status line's link, and Storyboard 20 put a daily action at the top of Home
without saying why. Both are answered in the Storyboards. It ran as a separate pass in the same
session, not a fresh-context sub-agent, and says so on the PR.

**Did the docs drift?** No: Storyboards change nothing the Owner sees. The branch and worktree go
with the merge.

**Change**

- A track that can be interrupted saves its outside review's report beside its branch (a draft PR
  comment or a file outside the repo named for the ticket) as soon as it is written, so a second
  agent posts it rather than running it again.
- A check that every address a Storyboard names (`/s/:id`, `/w/:id/i/:idea`) parses to a page in
  `web/src/route.ts` would have caught Storyboard 20's; worth adding to `test/docs-links.test.ts`.
