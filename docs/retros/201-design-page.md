# Retro: issue 201, Settings shows the design language in light and dark (PR #218)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- Settings → Design draws the design language as the app draws it, by the doc's numbers, in
  Light or Dark for that page only, and reads every value from the browser rather than copying it.
- Review fixed voice and copy misses ("Try again" to Retry, the Exited title) and replaced a
  hand-made notice and a standalone destructive Button with the app's own parts, test-first.

**Went badly**

- Some of the specimen (the icon list, the type classes) is still written in rather than taken
  from where the app uses them.

**UX drift:** a scoped `.light` rule was missing from the design language until review.

**Did the docs drift?** No: design language 1.1 gained the sentence.

**Change**

- A specimen takes each sample from the code that uses it, never a copy.
