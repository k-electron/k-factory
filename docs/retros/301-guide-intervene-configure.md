# Retro: ticket 301, the guide's Intervene and Configure pages (this PR)

**Went well**

- The Host notice picture costs one call: the harness stops its server, and the spec's fixed
  clock makes the notice read "Last read just now" on every run.
- The Recover picture shows Save to a branch on real work: the scene makes the Workspace folder
  a git checkout with one change, as the Recover spec does.

**Went badly**

- The first Recover picture listed a second conversation, Running with its Transcript missing.
  The seed opened a fresh Session for the Waiting Idea beside the one its Move had opened, which
  no Owner would do. The Waiting Session is now the Move's own, and no other picture changed.
- Its sheet failed the check that a pictured sheet doesn't scroll sideways while the Session was
  Waiting, the same cause as ticket 341; the scene closes the Session first, as Recover is for
  work that can't Carry on.

**What review found:** nothing that changes the pages; each claim was checked against the
component that draws it.

**UX drift:** none; no screen changes.

**Did the docs drift?** No: the pages describe today's screens, and the pictures fail when those
change. The Update's own section stays in `docs/setup.md`, which another ticket owns; Configure
links its Afterwards.

**Change**

- Seed a scene the way the Owner would get there, so a picture never shows a state only a test
  makes.
