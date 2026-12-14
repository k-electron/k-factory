# 60. The board offers the Owner's value back after GitHub's is kept

ADR 0014 keeps GitHub's value when GitHub and the board both changed a field while GitHub was out
of reach, and notes the board's edit as not applied, with Dismiss. It left asking the Owner which
to keep out "for now", since a question would stop the board. Putting the Owner's text back was
select, copy and paste by hand (#363, Storyboard 13).

## Considered Options

- **Keep Dismiss, and the copy by hand.** Dropped: the likely next step is offered by hand only
  (principle 2), and a long notes text is easy to paste wrong on a phone.
- **Ask during the sync.** Dropped, as ADR 0014 said: the sync never waits on the Owner.
- **Offer both values on the note, after the sync.** Chosen.

## Decision (#363)

- The sync still keeps GitHub's value and notes the board's edit (ADR 0014). Nothing waits.
- The note offers **Keep GitHub's**, which clears it, and, per field, **Use mine**, which makes
  the board's value a new board change: an edit for a title or notes, a Move for a place. The
  next sync writes it like any other change, and the Idea is Not synced yet until then.
- Putting notes back replaces the Issue's body, which may hold an agent's spec, so it asks first
  (§3.4); GitHub keeps the body's edit history. A title or a place asks nothing.
- A field's note is cleared alone when its Use mine is taken
  (`DELETE /api/ideas/:id/not-applied/:field`); Keep GitHub's clears them all.
- A Move or a Finish of the Owner's that changes the Idea's place settles the place's note on the
  Host, as any Move clears an unknown `stage:` label: the Owner has placed the Idea anew. So
  Move back, or a Finish through its question (which may land later than the tap), needs no
  second call. A Move read from GitHub's labels leaves the note.
- Keep GitHub's is the sheet's one default while the note shows, unless a Session leads
  (Storyboard 3); the first Route and Start Session step back to outline meanwhile.

## Consequences

- Keep GitHub's replaces Dismiss: the same act, named by what it keeps.
- Use mine is an ordinary board change, so it can be overruled again if GitHub changes the same
  field before the next sync reaches it, and the note comes back.
