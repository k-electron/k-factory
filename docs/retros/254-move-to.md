# Retro: #254, Move an Idea to any Stage from a list grouped by its Flow (this PR)

A feature from the UI-choice audit (ADR 0047), sized as a feature and grilled on the issue
before building: the calls are in the PR. It builds on #438's Combobox and its fit inside a
sheet.

**Went well**

- #438 had already done the hard part: Base UI's Combobox inside both sheets, its filter that
  leaves a phone's keyboard down, and Escape on a wide screen. Move to only had to group its items
  and say what each does.
- The grouping is a pure function (`moveTo.ts`), so the order of the groups, the notes and "adding
  a Stage adds one item to the right group" are unit tests, and the e2e spec checks only what the
  Owner sees.

**Went badly**

- Moving the Routes past the first two into the list broke more specs than the picker's rename:
  `routes`, `routes-settings`, `metro-phone` and `terminal-panel` tapped a third or fourth Route
  Button. A first run of the neighbours by name missed them; a `grep` for the Route names found
  them.
- The first e2e guessed Grill's fourth Route went to Build; it goes to Implement. The list read
  from the real Pipeline, so the test was wrong, not the code.
- The focus check used `click()`, a mouse on the phone project, and Base UI rightly focused the
  filter; `tap()` is the gesture the check is about.
- Main moved twice under the branch (ticket 480's Spinners, ticket 180's drops, the Flow tabs);
  the merge conflicted only in the Storyboards' gap tables, where both sides removed rows.
- A duplicate: this track's PR for ticket 180 (514) and another track's (506) made the same change;
  506 merged and 514 closed. Two tracks were handed one ticket.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: nothing hard. Settled while wiring: `MoveTo` takes the Finish confirmation from its context rather
  than a prop; `moveTargets` and its type went with the Select. Kept: the queued Idea's Move to
  is passed into `IdeaFields` as children so it shares the sheet's one `moving`.
- Spec: issue 254's checks hold (an Idea on Grill opens on "On Grill" in order, then "Other
  Flows" naming each Flow; Diagnose moves it onto Diagnose; the label `Move to` and the name "Move
  to: moves the Idea"; a new Stage adds one item). Screenshots before and after are in the PR.
  Not built here: Move to shows no Spinner after a second, as no picker does yet (ticket 480 gave
  Buttons theirs).

**UX drift:** a Stage on no Flow (Implement, on Small only through a Route) sits under "Other
Flows" with no Flow named, since a Move there names none. The design language's Select row no
longer names the Stage picker, and its Combobox row names Move to.

**Way through:** Storyboard 6, step 2, and Storyboard 7, step 2: their as-built columns match,
the #254 gap rows are gone, and the walks pass at their budgets. No tap added: picking is the Move.

**Did the docs drift?** The guide's Steer and Review pages said "Stage"; they say Move to now.
Storyboards 6, 7, 9 and 13 and the design language change here, and `pnpm docs:screenshots`
redrew the Idea sheet, Routes and start pictures. The branch and worktree go with the merge.

**Change**

- When a change moves controls from Buttons into a list, `grep` the specs for every label that
  moved, not only for the control that was renamed.

**Order:** #254 leaves the order; #359 is first.

**What the gate found**

- iPhone: "Done is offered at any Stage" timed out with Move to's list still open. The spec
  pressed Escape after clicking Move to; WebKit moves focus into the list's filter a frame after
  the list draws, and an Escape before then is lost, as in issue 538. The spec now waits for the
  filter's focus first. On a phone there is no Escape key, so the Owner never meets this.
- iPhone: the Idea sheet's top-edge test failed again (issue 540, second sighting), on a sheet in
  the Idea queue; see that issue.
