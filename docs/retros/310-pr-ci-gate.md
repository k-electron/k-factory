# Retro: ticket 310, GitHub CI gates each PR and the pre-push check skips the browser suite (this PR)

**Went well**

- The harness was already safe to run in parallel (port 0, a `mkdtemp` folder and a tmux socket
  per process), so moving the browser suite to GitHub needed no test changes, only triggers.
- #302's unpushed work held the one piece still worth keeping (setup no longer asks for
  `gh auth setup-git`); the rest was written for the rule this replaces and went.

**Went badly**

- One serialized local gate on a 4-core box let three PRs merge in eight hours before anyone
  measured it. The gate's cost should have been watched as the tracks multiplied.

**UX drift:** none; no screen changes.

**Change**

- A gate that every PR waits on gets its throughput checked when the number of parallel tracks
  grows, not when the queue is already long.
