# Retro: ticket 331, an Update whose restart doesn't answer goes back, code and data together (this PR)

**Went well**

- The update's order already lived in `scripts/update-lib.ts` with stand-in steps, so every
  way going back can end (data moved or not, no Snapshot, going back failing, the old commit
  not answering) is a unit test, and the launchctl and file steps in `cli.ts` hold no decision.
- Putting a Snapshot back is tested on real files: a database with a WAL beside it, put aside
  whole, the Snapshot read back through the Store.

**Went badly**

- The first prune test planted copies stamped earlier today, so whether the new copy counted
  as newest depended on the hour the test ran. Copies stamped in a past month fixed it; a name
  stamped with the clock needs fixtures far from the clock.

**What review found**

- A Snapshot that couldn't be put back escaped as a bare exception, with no commits named in
  the outcome; it is now a failure that says so.
- After a go-back that couldn't start the server (no Snapshot, or going back failed), its
  LaunchAgent stayed unloaded, and the next hourly Update would have reported success with
  nothing running. An Update now starts an installed server it finds stopped.

**UX drift:** none; Settings' Version card shows the reason in words it already uses.

**Did the docs drift?** No: docs/setup.md's Updates part, GLOSSARY.md's Update and ADR 0052
change in this PR. The branch and worktree go with the merge.

**Change**

- A test of anything named by the time plants its fixtures well away from now.
