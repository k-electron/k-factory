# Retro: ticket 329, the Store takes a Snapshot before migrating (this PR)

**Went well**

- The store tests already rewind a database to any older schema, so "an older install opens
  with today's code" was one call; the Snapshot tests open the file it wrote and read the
  data back, not the code that wrote it.
- `VACUUM INTO` fits the Store's synchronous constructor, so the Snapshot happens exactly where
  migrations do, with no new step in the updater.

**Went badly**

- The spec went up without the Docs section the docs rule asks for; it was added before the
  first ticket started.

**What review found**

- See the PR's Review section.

**UX drift:** none; no screen changes.

**Did the docs drift?** No: docs/setup.md, GLOSSARY.md and ADR 0052 change in this PR. The
branch and worktree go with the merge.

**Change**

- A spec's template check: write the Docs section with the spec, not after.
