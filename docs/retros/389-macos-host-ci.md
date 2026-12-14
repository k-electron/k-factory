# Retro: ticket 389, install, update, rollback and uninstall run on a macOS CI runner (this PR)

**Went well**

- The update's steps were already a pure function over injected steps (`update-lib.ts`, ADR
  0052), so the run needed no seam in k-factory's own code: it drives the real command on a
  real Mac, with stand-ins only at the edges (GitHub, Tailscale, Claude Code).
- A forced failure that migrates once and then never answers was one fixture imported by one
  line in a commit of the run's own, so it builds and passes the tests as a bad `main` would,
  and fails only at the restart, the case ADR 0052 is about.

**Went badly**

- No macOS here, so the script could only be tried on GitHub's runner; each try is one run.
- The first run did its job: the Owner's install would have stopped, as five unit tests failed
  on a Mac. The harness named its folders through macOS's `/var` link while the programs it
  starts report `/private/var`; it uses real paths now (Red with a linked temp folder, as on a
  Mac). And the launch log test passed 1.2 MB of arguments, past macOS's 1 MiB; it passes 600 KB.
- The second run's "nothing left" check found Vitest's token in
  `~/Library/Application Support/vitest`, written by the tests install runs. The Host's build
  now runs them with a home inside the checkout's `.runtime/`, so it goes with the checkout.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the plan's file list matches `CLAUDE_CODE_FILES`'s shape, with a trailing `/` for
  a folder; the script's checks each say what they check in the run's log.
- Spec: every acceptance criterion has its check: a clean install by setup.md's steps and the
  server answering; an update to a newer commit; a forced failure that goes back with code and
  database; nothing left after `uninstall --purge`, against the runner as it was before; and
  setup.md corrected where the run showed it wrong (Remove left the folder step 3 made).

**UX drift:** none; no page changes. `uninstall --purge` now names the folder setup made as
what's left to delete.

**Way through:** no step changes.

**Did the docs drift?** setup.md's Remove, CONTRIBUTING's CI section, ADR 0051 and `ci.yml`'s
header say what the job does; the grill is `docs/grills/2026-12-14-macos-host-ci.md`. The
branch and worktree go with the merge.

**Change**

- A step only one machine can run gets a CI job on that machine before the first real use, not
  after: the run is cheaper than the Owner's first install going wrong.
