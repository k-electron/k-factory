# Retro: issue 646, a fresh Session's attached screen stayed empty in the /size test (this PR)

**Went well**

- k-bench's hint, to read where the banner came from, led to the test's own helper.
  `attached` waits for the socket's first message and drops it. The /size test only starts
  collecting after that. Logging the messages showed what tmux sends on attach: its setup
  first, then the redraw with the banner. On a loaded runner both can come in one write, and
  then the banner is in the message the test never reads. `attached` now collects the screen
  from the first message, and the test reads that.

**Went badly**

- No Red: tmux sent them as separate messages in every run here, so the missed message can't
  be made to happen on demand. The terminal unit tests pass three times over.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: one listener in the helper replaces the test's own. Nothing waits longer.
- Spec: the issue asked whether the banner was printed before the attach and not replayed. It
  was replayed, in a message the test dropped. A real terminal keeps every message.

**Findings that affect real use:** none. The page's terminal writes every message it gets.

**Did the UX drift?** No.

**Did the docs drift?** No. The branch and worktree go with the merge.

**Change**

- None.
