# Retro: ticket 613, the test harness removes its folder only once its panes' programs have ended (this PR)

**Went well**

- The race was made to happen on purpose, on Linux, in a few lines: a pane's shell that catches
  tmux's hang-up and stop signals and writes into the harness's folder for half a second more.
  Without the fix, the folder came back after `close()` had removed it; with it, `close()`
  waits and the folder stays gone. The new test runs in under a second.
- The fix stayed in the harness, so every test that closes one gets it, and the recovery test's
  own check is unchanged.

**Went badly**

- Main went red at a462e7f on a blocking job, from a test helper, not from k-factory. `close()`
  trusted `tmux kill-server` to mean the panes had gone; it returns as soon as tmux has signalled
  them. Seen once, on macOS only, where a loaded runner leaves a dying Claude Code stand-in more
  time to write.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the harness keeps to its own shape (tmux called through `execFile`, as `clients()`
  and `paneSize()` do), and the wait has no `expect` in it, since Playwright specs import the
  harness too. Listing pane processes stays out of `TmuxDriver`, which k-factory itself doesn't
  need it for.
- Spec: the ticket asked the harness to wait until whatever writes into the folder has gone,
  without loosening the test's check. It waits on each pane's whole process group, which holds
  what Claude Code (or the fake) starts. It doesn't wait on the server's own children, such as
  a `tmux` call still in flight when the server stops; none of those writes into the folder
  except the recovery test's noting `tmux`, and that one only for a failed `new-session`, so it
  is noted here and dropped.

**Findings that affect real use:** none; this is test code. The order gains #612, the Answer
chip's float flake filed with PR 611, which was missing from it.

**Did the UX drift?** No; nothing the Owner sees changed.

**Did the docs drift?** No page describes how the harness closes; the order and ROADMAP.md
gain #612.

**Cleared up with the merge:** the branch and its worktree go with the merge.

**One change for next time:** a test helper that stops a server should wait for what it
stopped, not for the stop command to return.
