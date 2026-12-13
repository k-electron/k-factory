# Grill: Flow tabs that fit (#258)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #258, Storyboard 1 (step 2) and Storyboard 8, design language
§1.7, §2, §2.1, §2.3, §3.1, §3.8 and §3.9, ux principles 5, 11, 12, 15, 17, 18 and 24, ADRs
0028, 0029, 0047 and 0048, the grill of #172 (`2026-12-13-waiting-rolls-up.md`) and the code on
`main`. The calls the agent made are marked **(call)**.

## The Intent

Intent 1, Catch up (Check), step 2: a Workspace's board, many times a day, on a phone. The Owner
looks for where work moves and which Flow has something for them, then Steers within it. Most
Ideas run on Grill and several Flows sit empty; Flows grow with the product (Decide came later).
On a 412 px phone today only Grill, Small and Wayfinder fit; Decide, holding an Idea, is off
screen to the right, and nothing says the row scrolls. Storyboard 1 step 2's as-designed column
is the frame (ADR 0048): "Tabs that fit the width, the rest under a DropdownMenu `More`".

## Questions and answers

1. **Does this clash with another ticket's grill?** #172's grill (question 1) says this ticket
   keeps the `1 Waiting` words on each tab and moves the rest under More, and its comment on
   #258 adds that a Flow that needs the Owner always keeps its own tab in view. Both hold here.
   #259 (the folding queue) changes the block above the tabs, not the tabs. No other open grill
   touches the Flow tabs.
2. **Which Flows get a tab?** A Flow with work: an Idea on it that isn't Done, or a Session on it
   that needs the Owner (a Done Idea's Finished Session that rang counts on its Flow, #172
   question 5). And the Flow being shown, whatever it holds. **(call)** A Flow with only Done
   Ideas has no tab: Done is finished work, folded away (§3.8), and Check asks where work moves.
3. **In what order?** The board's own order of lines, as today. **(call)** The ticket proposes
   "ordered by what needs the Owner then by count"; the agent keeps the board's order instead,
   because reordering on every Waiting or Move would slide tabs under the Owner's thumb
   (principle 12; #172 question 7 keeps the shown tab still for the same reason), and the same
   Flow in the same place is recognition over recall (22). What needs the Owner and the count
   decide something else: which Flows keep a tab when the row runs out of width (question 4).
4. **What if the Flows with work don't fit?** The row never scrolls sideways and never wraps.
   **(call)** The board measures its tabs and keeps as many as fit beside `More`, by priority:
   the shown Flow, then each Flow with a Session Waiting, then with a Bell, then by Idea count,
   ties by the board's order. The rest go under More. On a Pixel 7 three Flows with work fit
   beside More (Grill, Wayfinder and Decide, as the ticket measured); a fourth waits under More
   with its count, and with twelve Flows and four holding work the row still doesn't scroll. A
   Flow that needs the Owner keeps its tab ahead of any busier one (principle 17).
5. **What is More?** A DropdownMenu opened by a ghost icon Button, `Ellipsis`, after the tabs,
   named "More Flows" for a screen reader, holding the row's end, so a tab that comes at the end
   of the row moves nothing (§1.6; Storyboard 8's new decision adds a Decide tab under its sheet).
   **(call)** The icon alone, which §1.7 allows for More:
   the ticket offered `Ellipsis` with a word, but on a Pixel 7 the word cost the third Flow with
   work its tab (the row has 388 px; Grill, Wayfinder and Decide take 315). It sits beside the
   tab list, not in it, as a tablist holds only tabs (WAI-ARIA). It shows only when a Flow has
   no tab. Its rows (44 px on a phone, §2.1) are every Flow without a tab, in the board's order,
   each its dot, name and Idea count, and its Waiting or Bell words where it has them (only when
   more Flows need the Owner than fit).
6. **What does picking one do?** It shows that Flow's line, as a tab does: a step of its own the
   phone's Back undoes, with `?flow=` in the address (§3.1, ticket 401). While shown, the Flow
   has a tab in its board-order place and the underline glides to it; once the Owner picks
   another tab, it goes back under More. **(call)** No pinning: a Flow keeps a tab by having
   work, so the row stays the Flows with work and never fills with old picks.
7. **An Idea moves onto an empty Flow.** That Flow gets its tab at once, in its place; the last
   Idea leaving a Flow takes its tab away unless it is the one shown. **(call)** No motion of
   its own: a tab coming or going is a mark of where work is, as the `1 Waiting` words are
   (#172 question 10); the underline follows its tab as it does when a tab's width changes.
8. **Is this a DropdownMenu's job?** §2.1 says a DropdownMenu carries "three or more secondary
   actions on one thing". **(call)** Going to a Flow that holds nothing is a secondary way to a
   section that rarely matters, and the guide's row for sections that can outgrow the width
   (§2) changes to say so: "Tabs for those with work, the rest under More; what needs the
   Owner keeps its tab". The DropdownMenu row gains the same use. Not a Select: a Select chooses
   a value, and these are places in the address.
9. **A wide screen?** Its lines run side by side, all in view, so no tab is hidden there, but
   empty Flows take as much room as busy ones (principle 24). **(call)** The lines with work
   show as today; the empty ones fold under one Collapsible row after them, "Empty Flows" with
   their count, folded at first, and each Device remembers it open or folded per Workspace
   (§3.9), as Done does. It opens and folds as Done does (§1.6). A Flow being dragged to is
   opened first, by the Owner: a drag can't reach a folded line, as with Done.
10. **Which Flow does a board open on?** Unchanged from #172 (§3.8): the address's, else Waiting,
    else Bell, else the line that moved last, else the first. If that is an empty Flow (a new
    Workspace), it is the shown one, so it has a tab.
11. **An ADR or a glossary word?** Neither. It is cheap to undo and adds no thing to the model;
    More is a control, not a domain word. The design language's guide row and §3.8 change.

**UX:** Storyboard 1's walk keeps its budget (3 taps): the board already opens on the tab that
needs the Owner; what moves is that every Flow with work is now in view without a sideways
scroll, so the as-built column of step 2 and its Gaps row move. Storyboard 8's later walk names
"the Decide tab", which a Decide Flow with a child Idea now has. **Docs:** design language §2's
guide row, §2.1's DropdownMenu row and §3.8, the guide's Steer page, Storyboard 1, the board
screenshots, this record, and a retro.

## Tickets

Two, each test-first:

1. On a phone, only the Flows with work have tabs, fitting the width, the rest under `More`.
2. On a wide screen, the empty Flows fold under one row the Device remembers (blocked by 1, which
   adds what counts as work).
