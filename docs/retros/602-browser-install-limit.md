# Retro: ticket 602, a slow mirror fails the browser install by name (this PR)

**Went well**

- Main's own runs showed the install takes 25 to 40 s, so two minutes a try is about four times
  that. Two stuck tries cost four minutes, which leaves a shard time to run its tests when the
  second try gets through.
- The script is plain `sh` around `timeout`, which signals the install's whole process group, so a
  stuck `apt-get` under Playwright stops with it.
- The unit tests run the script for real around a stand-in command: one stuck, one that fails
  once, one that passes.

**Went badly**

- Nothing in this PR. The first idea in the ticket, caching the apt packages, would need the
  runner's `/var/cache/apt` restored as root; a limit and a second try were enough for what the
  ticket saw.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: one script beside `ci-apt-sources.sh`, the same shape and header. The workflow step
  says why in its comment.
- Spec: both browser jobs use it after the apt-sources step, and a failure names the download in
  an `::error::` line.

**Findings that affect real use:** none.

**Did the UX drift?** No; this is CI only.
