# Retro: ticket 602, a slow mirror fails the browser install by name (this PR)

**Went well**

- Main's own runs showed the install takes 25 to 40 s, so two minutes a try is about four times
  that. Two stuck tries cost four minutes, which leaves a shard time to run its tests when the
  second try gets through.
- The script starts the install in a process group of its own and stops the whole group at the
  limit, so a stuck `apt-get` under Playwright stops with it.
- The unit tests run the script for real around a stand-in command: one stuck, one that fails
  once, one that passes.

**Went badly**

- The first script was `sh` around GNU `timeout`. The macOS Host runs the unit tests too, and a
  Mac has no `timeout`, so three tests failed there; I hadn't thought of the Host as a place
  these tests run. The script is now Node, which both have, and a test runs it with only `sh` and
  `sleep` on its way.
- The macOS Host got no runner twice on this PR (#608's case) before it ran and showed that.
- The first idea in the ticket, caching the apt packages, would need the runner's
  `/var/cache/apt` restored as root; a limit and a second try were enough for what the ticket saw.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: one script beside `ci-apt-sources.sh`, with the same kind of header, in Node like `pr-gate.ts`. The workflow step
  says why in its comment.
- Spec: both browser jobs use it after the apt-sources step, and a failure names the download in
  an `::error::` line.

**Findings that affect real use:** none.

**Did the UX drift?** No; this is CI only.
