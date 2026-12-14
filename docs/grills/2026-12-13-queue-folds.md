# Grill: the Idea queue folds (#259)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #259 and its comments, Storyboard 10 (step 2) and Storyboard 1
(step 2), design language §1.3, §1.5, §1.6, §2.3, §3.8, §3.9 and §3.12, ux principles 1, 12, 19
and 20, ADRs 0047, 0048 and 0049, the grill of #258 (`2026-12-13-flow-tabs-fit.md`), the prior
audit (`docs/research/ux-audit.md`, "Add an Idea") and the code on `main`. The calls the agent
made are marked **(call)**.

## The Intent

Intent 10, Capture an Idea (daily), and Intent 1, Catch up (many times a day), both on a
Workspace's board on a phone. Ideas are thrown into the Idea queue "at any time" (VISION.md), so
it grows, and today every queued chip shows: from about twenty the Flow lines start below the
first screen, and the Add field sits at the top of the queue, out of the thumb's reach.
Storyboard 10 step 2's as-designed column is the frame (ADR 0048): one full-width block, the
newest five chips, a ghost `Show all N`, and the add form under the chips.

## Questions and answers

1. **Does this clash with another ticket's grill?** #258's grill changes the Flow tabs under the
   queue, not the queue; with the queue folded the tabs stay on the first screen as that grill
   assumed. #361 (open) owns the queue from 1024 px, and #175 owns Add's size and words. No other
   open grill touches the board's queue.
2. **Where does the block apply?** Wherever the board is one column: a phone, and the panel
   beside a terminal, which is the same narrow board. **(call)** A wide board keeps its row (the
   pill on the left, the field and chips beside it) until #361 spans it across the board; the
   Storyboard gives the wide block to #361, and folding a row that #361 will replace would be
   built twice.
3. **What does the block hold, top to bottom?** The Stop's pill (`Idea queue` and its count) as
   the heading row, the older chips folded, the newest five chips at full width, the ghost
   `Show all N`, then the add form. With no Ideas, the empty picture sits where the first chip
   will go, above the form (Storyboard 10 gap row; §3.12's words stay). **(call)** The heading is
   the pill the queue already has, not a new heading: it is the queue's Stop on the board, the
   chip's drop target and what drags read aloud, and every Stop wears one.
4. **Which five show?** The last five in the queue's order, the order the board already draws,
   which is the order Ideas were added. **(call)** An Idea moved back to the queue from a Stage
   keeps its place in that order, so an old one may land in the folded part; the count in the
   heading says it arrived and `Show all` finds it. Moving it to the end would change the
   Host's order of Ideas, which other places read; not worth it for this ticket.
5. **When is there a fold?** Only with more than five queued Ideas. Five or fewer show whole with
   no button. **(call)** Six folds one chip: the rule stays one rule, and the block's height
   stops growing at the sixth Idea, which is the point (principle 1).
6. **Where do the folded ones open?** In place, in the queue's order: above the five, since they
   are older. The button stays under the chips. Its words are `Show all N` (N every queued Idea)
   folded and `Show fewer` open. **(call)** `Show fewer` names what pressing it does (§1.7
   button labels) and the count already sits in the heading.
7. **What carries the fold?** A Collapsible (§2.3, "a section the Owner folds away"), its
   trigger a ghost Button at the target size on a coarse pointer. The Device remembers it open
   or folded per Workspace (§3.9), as Done and the wide board's empty Flows do; it starts
   folded, and a Workspace that has gone is forgotten.
8. **How does it move?** By the board's glide (§1.6, ticket 188): opening fades the older chips
   in where they land and slides what is under them down; folding fades them out and slides
   the rest up; a new Idea fades in just above the form while the oldest shown one fades into
   the fold, so the form doesn't move once the queue holds more than five. No layout shift.
9. **What about drags?** The block is still the queue's Stop: a chip dropped anywhere on it lands
   in the queue, folded or not, and the pill lights when a held chip can reach it. A folded chip
   can't be dragged until `Show all` shows it.
10. **How does it look?** The block is a well: `shade-inset`, radius 10 px (`rounded-lg`), its
    chips at `shadow-resting` as they already are, the field with its border and no shadow; the
    heading on the well's own ground (Storyboard 10, Elevation and shade). The chips span the
    block's width.
11. **Does Add change?** Only its place: under the chips, in the thumb's reach (principle 19,
    §3.8 "A create action sits under its list"). Its look and words stay #175's; its draft stays
    the Workspace's on this Device (ticket 185).
12. **A new word, or an ADR?** No. "Idea queue" and "Stop" are in the glossary; the fold is a
    remembered Collapsible as §3.9 already allows. No ADR: nothing here is hard to reverse.

## Tickets

- #517: on the one-column board the Idea queue is one full-width well, Add under its chips.
- #518: a long Idea queue folds to the newest five, remembered per Device. Blocked by #517.
