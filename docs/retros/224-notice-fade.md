# Retro: issue 224, page notices finish their fade before they go (PR #225)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- Page notices fade all the way out instead of cutting off about 50 ms into a 200 ms fade.
- One reader for every motion token, `web/src/motion.ts`, so the unit bug ticket 188 found
  exists once; a Red e2e failed with the notice gone before its fade.

**Went badly**

- The Design page kept its own copy of the parse until this PR.

**UX drift:** none recorded.

**Did the docs drift?** Not recorded in the PR.

**Change**

- A rule fixed in one place gets its shared helper in the same PR.
