# Retro: issue 318, the terminal-size check red once on GitHub CI (this PR)

**Went well**

- Running the check in a loop while the whole unit suite ran beside it reproduced the failure
  locally (1 run in 12), with the same answer GitHub saw: `size: 100x30`. Logging how long the
  claim's window resize took showed it was never the cause: 4 to 53 ms, far under the half second
  the keys wait.
- Stopping the stand-in (`SIGSTOP`) across the resize and the keys turned the race into a
  failure every time: on waking it reads the keys before it handles the resize signal. The new
  check holds that order, and the same loop under load then passed 15 runs in 15.

**Went badly**

- The issue's guess (tmux holding back the resize) and its fix (wait for the laptop's pane size
  before typing) didn't fit: the laptop only claims the Session by typing, so its size can't come
  first. The fault was in the stand-in: its `/size` said it asked the terminal, but
  `process.stdout.getWindowSize()` returns the size Node cached at the last `SIGWINCH`.
- A comment claiming what a stand-in measures had no check of its own, so nothing caught it
  saying one thing and doing another.

**UX drift:** none; no screen changed.

**Way through:** none; no Intent's Storyboard crosses a test's stand-in.

**Docs drift:** none; no page describes the stand-in's `/size`. The branch and its worktree are
removed with the merge.

**Change**

- A flake's issue that guesses its cause gets the guess measured first (a loop under load, the
  suspect step timed) before its fix is written; here the guessed fix would have kept the flake.
