# Retro: ticket 363, a change that wasn't applied leads the Idea's sheet, with Keep GitHub's or Use mine (this PR)

**Went well**

- The Host side came first and small: one field's note clears alone
  (`DELETE /api/ideas/:id/not-applied/:field`), tested over HTTP before any screen used it.
- Six phone specs were written from Storyboard 13 before the note was rebuilt, and all six went
  green on the first build of it. Storyboard 13's walk now runs to the outcome, two taps, and
  its shift check holds the fold away.
- The note moved into its own component (`NotAppliedNote.tsx`), so the Idea sheet, already the
  longest file in the app, lost a component rather than gaining three.

**Went badly**

- A Finish through its question resolves before the Owner answers it, so "Move back, then clear
  the place's note" from the phone could clear a note for a Finish that never happened. The fix
  was a Host rule instead: a Move or a Finish of the Owner's that changes the place settles the
  place's note, as any Move already clears an unknown `stage:` label (ADR 0060). It took a
  second Red and Green on the Host that the grill hadn't planned.
- The session that started this ticket stopped between the Host's Green and the phone's Red, so
  the work was picked up from the notes and the commits.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: `sessionFirst` no longer said what it held once a note could take the default, so
  it is `defaultAbove`, with its three cases in its comment (Mysterious Name). The store read the
  Idea twice to clear one field's note; it reads it once. Values sit in a `fieldset`, which
  gives each its group and name, as the linter asks. `Show all` opens the clamped well in place
  with a Button that says it is expanded: a Collapsible's content would hide the clamped lines
  it is meant to open, so the design language's Collapsible is kept in spirit, not in part.
- Spec: every acceptance criterion holds and has a test, the fold away through the walk's shift
  check. Not covered by a spec: `Show all` on a value past four lines; it is measured on the
  page, so a check would need a long seeded value. Noted, not filed, since nothing the Owner
  does depends on it beyond reading. The Finish question for a place of Done, and a Stage since
  deleted offering no Use mine, are rare branches left to the code's own reading.
- check:all found one spec the change left behind: `warnings-attention-phone` looked for the
  old note by `Yours was:`. It finds the note by `wasn't applied` now and still checks its mark
  reads in the attention colour.

**Findings that affect real use:** none to file. Obscure and dropped: a Done Idea whose place
note names the Stage its Finish left shows two `Move back to` Buttons for the same Stage.

**Did the UX drift?** No. The choice rule (ADR 0047) picked two Buttons for two actions on a
fixed pair, an AlertDialog for what can't be undone, and the sheet keeps one default.

**Did the way through drift?** It came in: the budget from the board is 2 taps, 3 to put notes
back, as Storyboard 13 designed. The status line's link stays with #364.

**Did the docs drift?** The guide's Intervene page, the glossary's Not applied, ADR 0014 (amended
by ADR 0060) and Storyboard 13 change with this PR; #363 leaves the order.

**Cleared up with the merge:** the branch and its worktree go with the merge.

**One change for next time:** when a phone action ends in a question that may land later (a
Finish, a confirm), put the follow-up on the Host, not after the tap's promise.
