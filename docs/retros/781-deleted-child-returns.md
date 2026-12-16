# Retro: issue 781, a child Idea deleted during a sync came back, with its Issue closed (this PR)

**Went well**

- The random walks found it and named the shape: a child decision deleted while a sync read its
  parent's sub-issues came back as a new Idea at its Stage, while its Issue was then closed as
  not planned, so the board and GitHub disagreed for good.
- Red first and certain: the fake GitHub can now hold the calls whose path holds a text
  (`gh-hold-path`), so the test deletes the child while the sync waits on the blocked-by read
  that follows the parent's sub-issues.
- The fix matches the read of the Issues list, which already passes over retired Issues: a sync
  adopts no sub-issue that is retired.

**Went badly**

- My first test was green for the wrong reason: it waited for a blocked-by read that an earlier
  sync had made, so the delete came after the sync had already closed the Issue. Waiting for a
  call still in flight made it red.

**What review found:** lint, typecheck and the children, API, GitHub and issue-link tests pass.

**Findings that affect real use:** deleting a decision in the moment a sync runs could bring it
back, at its old Stage, with its Issue closed. Now it stays deleted.

**Did the UX drift?** No.

**Did the docs drift?** No.

**Change**

- When a test waits for a call to have happened, it waits for one in flight now, not for any in
  the log.
