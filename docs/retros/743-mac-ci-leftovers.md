# Retro: issue 743, the macOS runner's leftovers in CI (this PR)

**Went well**

- Once every job ran on Ubuntu (ticket 677), the guard for a job no runner picks up (ticket 608)
  and the Tailscale stand-in had nothing left to guard. Removing them took 262 lines and no
  behaviour: the gate still fails a cancelled run, and the one Tailscale case worth keeping (taking
  k-factory's entry down beside its Preview's, ticket 654) moved to a unit test of the install
  library, where it reads the parsed config directly.

**Went badly**

- The survey that found these leftovers also called the Mac reason in `ci-browser-install.ts`
  stale. It isn't: the Owner's Mac still runs the unit tests at install and update, so that
  reason stays.

**What review found:** nothing beyond the above; the checks on the four touched test files (39
tests), lint and typecheck pass.

**Findings that affect real use:** none.

**Did the UX drift?** No; nothing the app draws changed.

**Did the docs drift?** CONTRIBUTING.md described ticket 608's guard and the workflow's header
retold what CONTRIBUTING and the ADRs already say; both cut. The branch and worktree go with the
merge.

**Change**

- None.
