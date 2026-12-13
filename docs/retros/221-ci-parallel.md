# Retro: issue 221, CI gives its verdict in about 4 minutes (PR #222)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- One serial job became parallel jobs running the same checks, and nothing was skipped; the PR
  shows medians before and its own runs after.
- CI stopped downloading the full browser it didn't use, and a SHA-pinned cache action came in.

**Went badly**

- Runner minutes go up, since each job pays its own setup; recorded as the trade.

**UX drift:** none; CI.

**Did the docs drift?** Not recorded in the PR.

**Change**

- Measure before and after on the real runner, as here, for every CI change.
