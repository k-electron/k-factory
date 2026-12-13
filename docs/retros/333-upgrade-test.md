# Retro: ticket 333, the first install's data is upgraded to today's schema in a test (this PR)

**Went well**

- The fixture is frozen SQL, the first migration's tables copied as they were plus rows like
  the Owner's, so it stands for the installs already out there and doesn't move with today's
  code. It uses the Spec and Tickets Prompts as the first install shipped them, so the
  migration that rewrites untouched Prompts runs for real.
- Expected values are literals, and "today's schema" is read from a brand-new install, so no
  assertion recomputes what the code does.

**Went badly**

- A test of behaviour that already works can't start red. Breaking two migrations by hand (the
  Session opens backfill and the Spec Prompt rewrite) and watching two of the three tests fail
  stood in for the Red commit; that run isn't in the history, only described in the PR.

**What review found**

- The shipped Review Prompt was checked only as "no longer the first one", which any change
  would pass; it is now checked against today's words.

**UX drift:** none; a test only.

**Did the docs drift?** No docs: nothing a reader sees or does changes. The branch and worktree
go with the merge.

**Change**

- A migration that rewrites the Owner's data by matching shipped text gets a row in this
  fixture that matches and one that doesn't.
