# Retro: issue 188, Moves on the board glide (PR #220)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- A dropped chip waits where it was let go and slides into its slot; neighbours, Stops and lines
  glide with it by transform (`useGlide`), and a drop that goes nowhere slides back.
- Review found that the production build writes motion tokens in seconds and the board read them
  as milliseconds, so every slide ran for 0.3 ms. Fixed test-first (Red e144052, Green 91f58e3).

**Went badly**

- The implementer's demo was recorded with that bug, so it showed jumps as glides until it was
  re-recorded.
- A GLOSSARY _Avoid_ word reached a data attribute, and two timings were hard-coded.

**UX drift:** a token rule (design language 1.6 rule 2) broken until review.

**Did the docs drift?** Not recorded in the PR.

**Change**

- Read a motion token through one helper that knows its unit (done next, in ticket 224).
