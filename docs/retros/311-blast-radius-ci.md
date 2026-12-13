# Retro: ticket 311, GitHub CI runs only the tests a PR can affect, and everything when unsure (this PR)

**Went well**

- The plan is a pure function of paths and test sources, so each rule and each fail-safe case
  is one unit test on made-up files, and the workflow only wires its outputs.
- Unit selection reuses Vitest's own module graph (`vitest related`), so it can't drift from the
  imports; only the tests that read the repo as text needed a rule of their own.

**Went badly**

- Main's CI was red for three merges (#275, #306, #308) on a browser test that typed into a
  Session before its Claude Code read keys (#315). With CI only on `main`, nothing stopped the
  next merge; PR runs (ticket 310) now would have.

**What review found:** the plan was sure where it shouldn't be: deleted app code shrank the
unit run, an `e2e/` file no spec imports ran no spec, and many picked specs ran in one shard.
Each now runs more or spreads out, with a test.

**UX drift:** none; no screen changes.

**Change**

- Read main's CI verdict after each merge, and treat red on `main` as the next thing to fix.
