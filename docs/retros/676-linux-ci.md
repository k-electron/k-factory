# Retro: ticket 676, CI runs on Linux runners only (this PR)

**Went well**

- The split was clear from the script: everything about install, update, rollback and uninstall
  goes through `launchctl` and `~/Library`, and `k-factory install` refuses anything but macOS;
  the Workspace check only needs the server running, which Linux CI already does in every e2e
  shard. So the move is the server started from the built checkout, and nothing new was built
  for the Mac half: `k-factory status` already says whether the server and the update are loaded
  and answering.
- The Workspace check was tried locally on Linux, trimmed to the Session's steps, before any
  push: server, Workspace, Idea, Session, the typed Prompt and the command all ran.

**Went badly**

- That trial failed first, and not because of Linux: since #675 (ticket 668) a message sent
  while a typed Prompt waits goes in under it after a blank line, and the server can't know the
  run had cleared the Prompt with Ctrl+U. So the old Mac script's `/bash` arrived as a second
  line and never ran. Main's own macOS Host run after #675 failed there (run 49636616226), so
  main is red until this merges. The new script types the command into the Terminal, as the
  Owner would after clearing the Prompt.
- This PR's first run failed one browser spec this PR doesn't touch: the terminal docs screenshot
  found an animation still running after #674's at-rest wait. Filed as #678 and added to the
  roadmap's Later flakes. The push with that roadmap line and one CONTRIBUTING.md line still
  naming a macOS job is the one re-run.
- #608 (the macOS job that got no runner) cost a re-run on several PRs today. It stops mattering
  here: no job waits on a macOS runner any more. The no-runner report it added stays, as it
  names any hosted job GitHub drops.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the workflow header ran one line past the others' width; reflowed.
- Spec: every job on `ubuntu-latest`, no `brew`, no macOS script, the `host` job named "Host" and
  counted by `check` as before. The rollback's fixture (`forced-failure.ts`) went with the
  rollback; the Tailscale stand-in stays, as its tests check how `k-factory` reads Tailscale.

**Findings that affect real use:** install, update, rollback and uninstall are now checked only on
the Owner's Mac (`docs/setup.md` says to run `scripts/k-factory status` after install). #623
(the browser tests on a macOS Host) stays open: it is about the Owner's Mac, which CI no longer
stands in for.

**Did the UX drift?** No: CI only.

**Did the docs drift?** Fixed here: CONTRIBUTING.md, `docs/setup.md`, the workflow's comments,
ADR 0051's note and ADR 0065. The branch and worktree go with the merge.

**Change**

- None to the process. #675 changed `src/server/sessions.ts`, which the plan doesn't count as
  the Host job's, so its PR skipped the job and main's run caught the break one merge late: the
  trade ADR 0051 already makes for app code.
