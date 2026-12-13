# Retro: issue 440, an empty Reading view said only "No messages yet" (this PR)

**Went well**

- Found by the fresh-context outside review of Storyboards 5 to 9 (#286, miss 15) and small enough
  to build directly: one line under the Empty's title, held by the `/clear` phone e2e that already
  reached the empty view, which went red for the missing line before the change.

**Went badly**

- Storyboards 2 and 4 had carried the same gap under #184 (server words), which owns the error
  text, not this Empty, so the gap waited on the wrong ticket. Their rows go here, and #184 is told.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the words follow §4 (plain, the Owner's view, "Write below" names the Compose field
  without a new Button, §2.2 Empty). Nothing hard; no smells in a one-line change.
- Spec: both criteria met: the line shows after `/clear`, and Storyboard 5's as built and Gaps
  follow (with 2, 4 and 11).

**UX drift:** none: §2.2's Empty now holds in the Reading view.

**Way through:** no change to any budget; Storyboard 5's walk passes.

**Did the docs drift?** Storyboards 2, 4, 5 and 11 name the new line. The branch and worktree go
with the merge.

**Change**

- When a gap row names a ticket, check the ticket's scope covers it, not just its topic.
