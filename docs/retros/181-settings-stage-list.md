# Retro: issue 181, Settings lists the Stages and every edit saves on its own (PR #229)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- Settings lists the Stages as rows, each opening its editor as an addressed sheet; every edit
  saves on its own and a failed save keeps the text with a Callout at the field (ADR 0044).
- Review fixed two misses test-first: the Design page still listed RadioGroup as unused, and the
  editor focused its Name field on open, raising a phone's keyboard every visit.

**Went badly**

- Save-on-blur is duplicated with Workspace settings' rename; left because that sheet was out of
  scope.

**UX drift:** the editor's autofocus broke principle 1 until review.

**Did the docs drift?** No: ADR 0044 and design language 3.1 changed with it.

**Change**

- A sheet that opens on a phone takes the focus itself, never a field.
