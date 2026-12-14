# Grill: the Idea sheet has one primary action, and opening a Session by hand folds away (#257)

14 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #257 and its comments, Storyboards 2, 5, 6, 8 and 11, the #179
grill (`2026-12-13-idea-sheet-leads.md`), design language §3.4 and §3.9, ux principles 4, 12 and
25, ADR 0047, and the code on `main`. The calls the agent made are marked **(call)**.

## Questions and answers

1. **What is left of #257 on `main`?** The ticket asks to be rewritten from the Storyboards first.
   Since it was written, #454 put the latest Session's row first with its open action, #354 made
   that action the sheet's default while Claude Code works or Waits, and #253 made `Start {Flow}`
   a queued Idea's default. What is left: the manual open, "{Stage}: open a Session", is always
   open, and its `Start Session` (or `Type into Session`) is a filled Button whenever the Session
   row isn't leading, a second default beside the first Route (Storyboard 2, step 2, as built);
   and Recover shows on an Idea that has never had a Session.
2. **What is the sheet's default rule, rewritten?** From the Storyboards (5 to 9, 2, 3, 8): Answer
   while a Session is Waiting > Open Session while Claude Code works > `Start {Flow}` on a queued
   Idea > `Start Session` at a Stage with no Session yet > the first Route; none while Tickets or
   Child Ideas are open. All but the fourth are built. **(call)** The fourth is #367's, next in the
   order: it puts `Start Session` on the Session row's place, so this ticket doesn't build half of
   it. Here the manual open never holds the sheet's default.
3. **Fold or Dialog for the manual open?** **(call)** A fold: Storyboard 2 says it "folds away
   under `Open a Session…`", and a Collapsible keeps the policy and the Launch options in the
   sheet's own flow, where a Dialog would stack a layer over a sheet (§2.1, sheets never stack).
   ADR 0047's choice rule agrees: a rare form, a few fields, shown in place.
4. **What does the folded row say?** `Open a Session…` with the Stage's name after it,
   `Open a Session at Build…`, a ChevronRight that turns as it opens, the row at target size (44 px
   on a coarse pointer), as Progress's folds look (§2.3).
5. **Folded or open by default, and remembered how?** **(call)** Folded: it is the rare job
   (#257, Intent). The Device remembers an unfold for every Idea sheet (§3.9, "which Idea sheet
   folds are folded"), like Progress's folds.
6. **Inside the fold, is `Start Session` a default Button?** **(call)** No, outline. The fold is
   part of the sheet, which keeps one default (§3.4); the fold's one Button is plain to see once
   it is open, and the Owner opened it to press it.
7. **Does `Type into Session` stay?** Yes, inside the fold: picking Continue with a running
   Session still types the Stage's Prompt into it. It is the only way to type a Stage's Prompt
   into a running Session by hand.
8. **When does Recover show?** **(call)** Once the Idea has had a Session: a Session of its own on
   the Host, or a Session open in its History (a Session since removed still left work or a
   conversation). Until then the foot holds `Delete Idea` alone. A Session Closed from its page
   still counts.
9. **Does anything move as the fold opens?** It grows down (§1.6, as the folds in #65 do): what
   sits under it, History and the foot, slides down; nothing above it moves.

## Ticket

#257 stays one ticket: the fold, its memory and Recover's condition. Acceptance, rewritten:

- Phone e2e: an Idea at a Stage with a Session handed back shows exactly one default Button, the
  first Route; the manual open is folded under `Open a Session at {Stage}…`.
- Opening the fold shows the policy and `Start Session`, outline; opening by hand still works with
  either policy; the fold stays open on this Device for the next sheet.
- A queued Idea with no Session shows no Recover; one that has had a Session does.
- Storyboard 2's gap row for #257 moves to As built; guide pages that name the manual open say
  where it went.
