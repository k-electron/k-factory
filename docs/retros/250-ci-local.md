# Retro: issue 250, pnpm ci:local runs every CI check and posts its result (PR #252)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- While GitHub Actions was off, one local command ran what both workflows ran and posted its
  pass on the PR's head as the merge gate; it refused a dirty tree or a stale head.
- Review widened the trigger test to the whole workflows folder and fixed counts lost to coloured
  output, test-first.

**Went badly**

- Turning Actions off sat against principles 5 and 6; it was the Owner's decision, recorded in
  the application note, and reversed later (ADR 0051).

**UX drift:** none; tooling.

**Did the docs drift?** No: CONTRIBUTING, AGENTS.md and the workflow headers changed with it.

**Change**

- A temporary rule says when it ends.
