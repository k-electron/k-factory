# Retro: ticket 332, a deleted Idea stays deleted when its Issue's close is delayed (this PR)

**Went well**

- The audit for #328 found it by reading what the server keeps only in memory; the fake gh's
  `gh-silent` switch and the harness's restart made both ways it went wrong a test in a few
  lines, each failing for the reason found (the Idea came back).

**Went badly**

- The bug predates the question: a delete made offline brought the Idea back even without a
  restart, because the in-memory mark was cleared when the close failed. ADR 0014 covered
  offline edits and Moves, not deletes, and nothing asked what a delete leaves to do later.

**What review found**

- Deleting a Workspace while one of its Ideas' Issues opens would have hit the new table's
  foreign key and skipped closing that Issue, which the old code still closed. A retired Issue
  is now kept only while its Workspace exists; otherwise it is closed once, as before.

**UX drift:** none; no screen changes.

**Did the docs drift?** ADR 0014 now says a delete waits like an edit. No guide or setup page
describes deleting offline. The branch and worktree go with the merge.

**Change**

- A grill on anything done behind the answer asks what a restart or an offline GitHub leaves
  undone, and where that is kept.
