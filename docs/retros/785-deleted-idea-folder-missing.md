# Retro: issue 785, an Idea deleted while its folder was missing left its Issue open (this PR)

**Went well**

- The second round of random walks found it: a folder went away, an Idea in it was deleted, the
  folder came back, and its Issue stayed open with no Idea, for good.
- Red first in one short test beside the other deleted-Idea tests: rename the folder away,
  delete, rename it back, sync.
- The fix reuses what a delete while GitHub is unreachable already does (ticket 332): the Issue
  is kept as retired, and a sync closes it once it can.

**Went badly**

- Nothing in this change.

**What review found:** lint, typecheck and the read-back, API, children, Workspace and recovery
tests pass.

**Findings that affect real use:** deleting an Idea while its folder was moved or unplugged left
its Issue open on GitHub. Now it closes, as not planned, on the first sync after the folder is
back.

**Did the UX drift?** No.

**Did the docs drift?** No.

**Change**

- None.
