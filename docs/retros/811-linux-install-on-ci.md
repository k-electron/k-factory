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

**What review found**

- (to come)

**Findings that affect real use:** (to come)

**Did the UX drift?** No.

**Did the docs drift?** No: setup.md, CONTRIBUTING.md, ADR 0051 and ADR 0067 say it in the same
PR. The branch and worktree go with the merge.

**Change**

- None.
