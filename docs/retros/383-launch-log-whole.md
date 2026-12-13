# Retro: issue 383, a test read a launch of the stand-in Claude Code before all its files were written (this PR)

**Went well**

- The Red test fails on the old stand-in every run, not by chance: twelve 100 kB arguments make
  each launch's `.args` long enough to write that a reader polling between launches lands
  inside one, and clearing each launch once it is read whole keeps every poll quick. One of the
  Red runs failed with the very "expected '' to be '1'" that main's CI hit.
- The test reads the log through the harness's own reader, now `readLaunches` in
  `test/fixtures/launch-log.ts`, so it checks what every test sees, not a copy of it.
- The fix removes the window rather than guarding it, as ticket 347's did: the stand-in writes
  its other launch files first, then writes `.args` beside its place and renames it in. No read
  is retried and no check is loosened.
- The focus view test passed 50 runs in a row with the fix while the race test and the
  workspace Session tests ran over and over beside it, and the race test passed 50 in a row.

**Went badly**

- Ticket 347's retro set the rule "a fixture that writes a file another process reads without a
  lock replaces it whole", but nobody swept the other fixtures for the same pattern, so the
  stand-in Claude Code kept its plain writes until CI caught one.
- The first draft of the race test let a launcher outlive a failed test and write into the next
  test's folder. It now stops and awaits its launches in a `finally`, and each launch names its
  folder.

**What review found**

- Standards: CONTRIBUTING's reflowed paragraph ran past the page's wrap (fixed); the race
  test's set of process ids was called `read` (renamed `wholeLaunches`). The whole-file write
  now lives in three fixtures; the scripts can't import the TypeScript one, as ticket 347
  found, so the comments tie them together instead.
- Spec: nothing missing. The stand-in's later files (`.input`, `.pastes`, `.statusline-*`) are
  written over a launch's life, not as its record, and tests read them inside `eventually`.

**UX drift:** none; test fixtures only.

**Did the docs drift?** CONTRIBUTING's Tests section now says the stand-in Claude Code logs each
launch, where tests read it, and that `.args` goes in last, whole. The branch and worktree go
with the merge.

**Change**

- When a retro sets a rule against a pattern, the same PR sweeps the repo for that pattern's
  other places, or opens an issue naming them.
