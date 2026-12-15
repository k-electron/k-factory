# Retro: ticket 670, the browser install's second try found apt's lock still held (this PR)

**Went well**

- The failed shard's log said exactly why: `Could not get lock /var/lib/dpkg/lock-frontend. It is
  held by process 2521 (apt-get)`. The fix is one line in the script that already prepares apt for
  the browsers' libraries.

**Went badly**

- Ticket 602's retry assumed stopping a try stops everything it started. The `apt-get` that
  Playwright's `--with-deps` runs is root's, under `sudo`, so the runner's user can't stop it.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: none.
- Spec: the second try now waits up to a minute for the lock, inside its 120 s limit.

**Findings that affect real use:** none to file; this is CI only.

**Did the UX drift?** No: CI only.

**Did the docs drift?** No: the script's header says it. The branch and worktree go with the merge.

**Change**

- None.
