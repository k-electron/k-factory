# Retro: issue 266, go straight to a Design page section by its number (PR #271)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- Every section has an address by its number, a heading that links to it and a row in a
  Sections index, built from the specimen's own list so new sections need no upkeep.
- Found on the way: a hidden span made the whole document scroll and pushed the TopBar away;
  fixed.

**Went badly**

- The ticket asked for a Select; the decision guide says Item rows with a filter, so the PR
  departed from it and explained why.

**UX drift:** the ticket itself drifted from ADR 0047; the build followed the ADR.

**Did the docs drift?** No: design language 3.1 gained the section address rule.

**Change**

- Tickets name controls by the decision guide, not by guess.
