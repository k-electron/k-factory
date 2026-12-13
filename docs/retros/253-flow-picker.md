# Retro: issue 253, start an Idea by picking its Flow from one list (PR #270)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- A queued Idea starts on a Flow picked from one list with one Start whose words follow the pick,
  instead of a button per Flow (ADR 0047's worked example); each Flow has a line on when to pick
  it.
- Review stacked picker and Start at every width so changing words never move the picker, and
  shared the picker with Add decision, test-first.

**Went badly**

- Settings imported a text field from the Stage editor (Feature Envy), and a `#96` slipped into
  a web/src comment; both fixed in review.

**UX drift:** none past review.

**Did the docs drift?** Not recorded; Settings gained a Flows section to edit the lines.

**Change**

- When a ticket needs an edit place that doesn't exist, say so in the ticket before building it.
