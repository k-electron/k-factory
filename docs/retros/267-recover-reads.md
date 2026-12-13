# Retro: issue 267, Recover says what each conversation said and how it ended (PR #272)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- Recover tells its conversations apart by an excerpt and how each ended, reads one in the
  Reading view's layout before Carry on, and Back steps back one place at a time.
- The Reading view took a source, so past conversations reuse it with no second renderer.

**Went badly**

- Carry on moved from every row to the conversation's page, departing from the ticket; and the
  Idea sheet's address, part of ticket 173, had to come in here.

**UX drift:** none past review; Skeleton rows were made the height of real rows.

**Did the docs drift?** No: ADR 0033, design language 3.1 and GLOSSARY changed with it.

**Change**

- When a ticket needs part of another, say which part in both.
