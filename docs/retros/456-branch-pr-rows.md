# Retro: ticket 456, the Idea sheet shows its branch and PR under On GitHub (this PR)

The last of #179's three tickets (grill `docs/grills/2026-12-13-idea-sheet-leads.md`, question
1), after #454 and #455. It closes #179.

**Went well**

- The sync already read each open Idea's sub-issues with ETags, so the PR read slotted into the
  same loop and the same cost rule: the existing "an unchanged repo costs no rate limit" test
  caught the new reads and they were 304s too.
- Storyboard 5 had drawn the rows, the ground and the order, so the sheet change was one section
  and one component.

**Went badly**

- Which PR "closes" an Issue has no REST answer: GitHub's exact link is GraphQL only. Reading the
  timeline for PRs whose description closes the Issue is close, but a PR linked only in GitHub's
  sidebar shows nothing (ADR 0055).
- The stand-in GitHub had no pull requests at all, so a third of the Red commit was teaching it
  timelines and pulls.
- Storyboard 5's step 2 "as built" still said "No latest reply", stale since #454; fixed here.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: (judgement, Mysterious Name) `readSubIssues` read the PR too: renamed
  `readSubIssuesAndPulls`. (judgement) `closes` was exported with no outside caller: made
  private. The 1.7 icon table's new rows broke its alignment: realigned. Kept: the link row's
  classes repeat Progress's child row's (a button there, a link here, two callers). A PR from
  another repo that closes `#n` and shares a number with one here is passed over rather than
  ranked, a rare case. Nothing hard: the new icons are in 1.7's table and on the Design page.
- Spec: every criterion met. Calls: On GitHub sits after a change that wasn't applied when there
  is one (Storyboard 13 puts that note right after the Session row); a Done Idea keeps the PR
  state it had when it finished, as it keeps its Tickets.

**UX drift:** none: the rows follow Storyboard 5 (Item rows, one `shade-band` ground, 44 px on a
coarse pointer). 1.7 now says `GitBranch` means a branch, for Save to a branch and the branch row
alike.

**Way through:** Storyboard 5 step 4 is reachable now (one tap from the sheet); its two gap rows
close.

**Did the docs drift?** The guide's Review page, Storyboard 5, design language 1.7 and ADR 0055
change in this PR. The branch and worktree go with the merge.

**Change**

- When a ticket needs the Host to read something new from GitHub, check first that the REST API
  exposes it; the grill should have named the read, not only "the PR linked to the Issue".
- Merging main in after ticket 479 landed failed `one-of-each`: On GitHub's heading was 14 px
  while every other section heading takes the Heading style (design language 1.2). Copy a
  heading from a neighbouring section of the same sheet rather than writing one fresh.
