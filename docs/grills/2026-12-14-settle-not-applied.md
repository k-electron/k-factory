# Grill: a change that wasn't applied leads the Idea's sheet, with Keep GitHub's or Use mine (#363)

14 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #363, Storyboard 13 (and 3 for a Waiting Session), design
language §1.6, §3.2, §3.4, §3.5 and §3.12, ADR 0014 and ADR 0047, the glossary, and the code on
`main`. The calls the agent made are marked **(call)**.

## Questions and answers

1. **Which seams are tested?** The Host's HTTP API, in `test/offline.test.ts`: settling one
   field's note keeps the others, and the Owner's notes put back after an overrule reach the
   Issue's body on the next sync. The phone, in a new `e2e/settle-not-applied-phone.spec.ts`:
   the note leads with Keep GitHub's as the sheet's one default, Keep GitHub's clears it, Use
   mine for notes asks first and puts them back, for a title saves without asking, for a place
   Moves back. And Storyboard 13's walk, through Keep GitHub's.
2. **One note or one per field?** One note, as built, since two overruled fields are rare.
   **(call)** Each field it lists shows its two values and its own **Use mine**; the note has one
   **Keep GitHub's**, which keeps GitHub's for every field still listed. A Use mine settles only
   its own field, so the Host clears one field's note: `DELETE /api/ideas/:id/not-applied/:field`,
   beside the existing `DELETE /api/ideas/:id/not-applied` that Keep GitHub's uses.
3. **Where does "On GitHub" come from?** The Idea itself: GitHub's value is what the board kept
   (ADR 0014), so the field already shows it. For a place, the Idea's Stage name, `the Idea
   queue` or `Done`. No new data on the wire.
4. **What does Use mine do, field by field?** Title: saves the board's text as an edit (the
   same PATCH the field makes), then clears the title's note; no question, since an edit undoes
   it (principle 9). Notes: an AlertDialog first, `Replace Dark mode's notes with yours?`,
   `The Issue's body on GitHub is replaced. GitHub keeps its edit history.`, **Replace notes**
   (destructive) and **Keep GitHub's** as the cancel, which only closes it (§3.4). Place: reads
   **Move back to {Stage}** and is the Move a pick of that Stage in Move to makes, landing in its
   Session as any Move does; **(call)** `Move back to the Idea queue` for the queue, and
   **Finish** for Done, through the usual Finish question. A Stage that no longer exists offers
   no Use mine. In every case the next sync writes the change, and the sheet says Not synced
   yet until then, as built.
5. **What is default while the note shows?** Keep GitHub's, the sheet's one default Button, and
   the first Route steps back to outline, as it does for a Waiting Session (ticket 354), so a
   reflex tap doesn't Move an Idea whose record is in question. **(call)** A Waiting Session
   outranks the note (Storyboard 3): its Answer stays the default and Keep GitHub's is outline
   then. An Idea with no Session yet keeps Start Session outline while the note shows.
6. **The two values?** Each labelled, **On GitHub** and **Yours**, in a `shade-inset` well, the
   Owner's own words reading as quoted text; one longer than four lines is clamped with **Show
   all**, a Collapsible's trigger under it.
7. **The fold away?** **(call)** The sheet's sections already glide (ticket 255): the note's
   section fades out as it leaves and the sections under it slide up by transform, so nothing
   jumps and the browser counts no layout shift (§1.6 rules 1 and 3), and under reduced motion
   it is a fade. A Collapsible's height would animate layout for the same end, so the glide it
   is; the walk's shift check holds it.
8. **ADR?** ADR 0060 extends ADR 0014: the board offers the Owner's value back after GitHub's is
   kept, which ADR 0014 left out "for now". The board still never stops on the question.

## Out of scope

- The status line and Home naming a change that wasn't applied: #364.
- The sheet's `shadow-overlay`: #283.
