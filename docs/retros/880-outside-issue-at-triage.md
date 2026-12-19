# Retro: an Outside Issue labelled idea starts at Triage (ticket 880)

## What happened

Ticket 879 decided that an issue someone outside the repo opens reaches the board only when the
Owner labels it `idea`, and that with no `stage:` label it starts at Triage on the Triage Flow.
Until now it landed in the Idea queue like the Owner's own Issues.

## Change

`GitHubIssue` gains `authorAssociation`, which `fromRest` takes from the REST answer
`readIdeaIssues` already gets, so there is no new read. `reconcile` calls `startOnFlow` with the
Triage Flow for a new Idea from an Outside Issue (association not owner, member or
collaborator), so a `stage:` label still places it, no Session opens, and a Triage Flow with no
Stages leaves it in the Idea queue. `test/outside-issues.test.ts` holds one test per acceptance
criterion through the fake GitHub, which now sends each issue's author association (owner when a
test gives none). The Capture guide gains how an issue someone else opened reaches the board.

## Notes

- Net lines in `src`: +12 across `github.ts` and `reconcile.ts`.
- Red held all the tests; only the two outside cases failed, since the Owner's, the stage-labelled
  and the no-Triage cases are today's behaviour kept.
- No Flow can be removed on the board, so "the Triage Flow removed" is tested as a Triage Flow
  whose Stages were all deleted.
- Left as is: an Outside Issue labelled `idea` and attached to a map between two syncs lands at
  Triage first, so the sub-issue rules don't move it onto its decision's Flow (they move only
  one still in the Idea queue). A Move fixes it; rare enough not to build for.
- A Triage Flow whose Triage Stage alone was deleted starts at its next Stage, as `startOnFlow`
  does for a child.
- UX drift: none. Way through: unchanged. Docs drift: the Capture guide. No picture changed.
- Built from a settled decision with the red-green loop, with no grill.
- The branch and its worktree are removed with the merge.
