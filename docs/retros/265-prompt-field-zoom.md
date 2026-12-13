# Retro: issue 265, edit a Prompt on a phone without the page zooming (PR #273)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- The cause was shadcn's fields dropping to 14 px past 768 px and the Prompt's own 12 px; every
  field the Owner types into is now 16 px on touch, and Prompts grow with their text.
- A machine check came with it: `test/fields.test.ts`.

**Went badly**

- The first cut kept fields at 14 px with a mouse, against design language 1.2; fixed test-first
  in review.

**UX drift:** caught: a size rule bent without an ADR.

**Did the docs drift?** No: design language 1.2 gained the line.

**Change**

- Fix the root component, not one field, as here.
