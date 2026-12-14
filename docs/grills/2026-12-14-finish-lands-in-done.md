# Grill: finishing an Idea closes its sheet and lands its chip in the opened Done fold (#366)

14 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #366, Storyboard 9 (and 1, 6 for the drop and the Routes),
design language §1.6, §2.3, §3.3, §3.4, §3.8 and §3.12, the glossary, ADR 0047, and the code on
`main`. The calls the agent made are marked **(call)**.

## Questions and answers

1. **Which words does the AlertDialog use, the issue's or the Storyboard's?** **(call)** The
   Storyboard's, drawn after the issue: "Its Session at {Stage} is still running. Leave it
   running, or stop it as the Idea finishes?"; **Finish**, default; **Finish and close
   Sessions**, outline; **Keep it at {Stage}** as the cancel. The glossary's verb for ending a
   Session on purpose is Close, so the issue's "Finish and stop Sessions" gives way. With two or
   more running, the line counts them: "2 of its Sessions are still running."
2. **Where does "Finish closes the sheet" live, given three ways to finish (a Route, Move to's
   Done, a drop on Done)?** In one place: every Finish already goes through
   `FinishConfirmation`'s `confirmFinish`. **(call)** It takes an `onFinished(idea)` that runs
   once the Finish has landed, from the board that owns the sheet and the Done folds, so the
   three ways land alike and a failed Finish (which throws first) keeps the sheet open with its
   Callout, as built (§3.10).
3. **What does `onFinished` do?** Opens the Done fold on the Idea's line, through `setDoneOpen`,
   which the Device already keeps (§3.9, ticket 185), so the next Finish lands in view too; and
   closes the sheet if it shows that Idea. A drop has no sheet open, so it only opens the fold.
4. **Does the chip need a new glide into the fold?** **(call)** No new code first: the board's
   `useGlide` already moves a chip from where it was drawn to where it is drawn next (FLIP,
   `decor-glide`), and reduced motion already turns that into a fade in place (§1.6 rule 8). The
   fold opening by height is §1.6 rule 1's one exception, as built for Done. The demo checks it
   by eye; if the glide doesn't cross from the line into the fold, that is a follow-up, not a
   reason to grow this ticket.
5. **What does a Done Idea's sheet offer?** **Move back to {last Stage}**, the Stage the Finish
   left, read from the Idea's newest Move with `toDone`. **(call)** The sheet's one default
   Button, as Storyboard 9 step 4 says (the issue said outline; the Storyboard, drawn later, says
   undoing the Finish is the one thing a Done Idea's sheet is for, §3.3 Finished, §3.4). Move to
   stays under it for any other Stage. An Idea finished with no Move on record (an old one) offers
   none and keeps Move to.
6. **What does Move back do?** The same Move as Move to's pick of that Stage (`moveIdeaTo`), so
   it opens the Stage's Session by its policy and the chip glides back.
7. **Reload?** The fold stays open: `setDoneOpen` writes the Device's value.
8. **The Storyboard 9 walk?** It walks on past the AlertDialog's Finish to the board, the chip
   showing in Done, in 3 taps (with the running Session), the Storyboard's budget.

## Out of scope

- The chip's dot after a Finish (ringed when left running, none when closed) is as built.
- #351's shadows.
