# Retro: ticket 811, the Linux install runs on a GitHub runner through systemd (this PR)

**Went well**

- A GitHub runner is a VM with systemd: with lingering on for its own user, as setup.md asks the
  Owner, it has a user manager, so the Linux install runs for real before the Owner's first one.
- The job follows setup.md's steps: clone where it says, dry run, install, status, a crash, an
  update to a new `main`, uninstall with `--purge`. A Session is open through the crash and the
  update, so `KillMode=process` is checked where it matters.
- It runs only when install, update or uninstall can move, so other pull requests don't pay for
  its two test runs.

**Went badly**

- No systemd on the build box, so GitHub's runner is the only place the job can run.

- The first run on GitHub passed every step: the Linux install had no bug to find. The whole job
  takes about five minutes, two of them the unit tests that install and update each run.

**What review found** (one pass, both axes, from a fresh read of the diff)

- Spec: piping `status` and `update` into `tee` hid their own exit status; each command's status
  is checked now. The update is checked by the commit the server reports, not only by the clone's
  HEAD and a new process. A process id of 0 and a failed `list-unit-files` can't pass a check.
- Spec: the plan missed files install and update load (`snapshots.ts`, `version.ts`,
  `recover-lib.ts`) and the stand-in a Session runs; they run the job now.
- Standards: the cleanup's second uninstall could fail a passing run under `set -e`; it can't
  now. The Claude Code stand-in's header names both jobs.

**Findings that affect real use:** none.

**Did the UX drift?** No.

**Did the docs drift?** No: setup.md, CONTRIBUTING.md, ADR 0051 and ADR 0067 say it in the same
PR. The branch and worktree go with the merge.

**Change**

- None.
