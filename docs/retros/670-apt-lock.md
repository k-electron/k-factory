# Retro: ticket 670, the browser install's second try found apt's lock still held (this PR)

**Went well**

- The failed shard's log said exactly why: `Could not get lock /var/lib/dpkg/lock-frontend. It is
  held by process 2521 (apt-get)`. The fix is one line in the script that already prepares apt for
  the browsers' libraries.

**Went badly**

- Ticket 602's retry assumed stopping a try stops everything it started. The `apt-get` that
  Playwright's `--with-deps` runs is root's, under `sudo`, so the runner's user can't stop it.
- The first fix, a minute's wait for the lock, failed on this PR's own run: try 1's apt-get was
  still downloading from a slow mirror when try 2's minute ran out. A wait can't fix a leftover
  that never ends, so a late try now also stops its apt-get with `sudo -n pkill`. Both stay: the
  wait covers the dpkg batch that apt-get may leave finishing.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: none.
- Spec: the second try now starts with no apt-get left from the first, and waits up to a minute
  for a dpkg still finishing, inside its 120 s limit.
- Standards (second change): `stopApt` ignores a missing or password-asking `sudo`, so the macOS
  Host's run of these tests, with only sh and sleep on its way, still passes.

**Findings that affect real use:** none to file; this is CI only.

**Did the UX drift?** No: CI only.

**Did the docs drift?** No: the script's header says it. The branch and worktree go with the merge.

**Change**

- None.
