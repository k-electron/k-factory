# 72. A Stage suggests its next step or forks, and each Route says why

Amends ADR 0009. The grill is
[2026-12-20-suggested-choices](../grills/2026-12-20-suggested-choices.md).

The Owner wants k-factory to take a stance: follow Matt Pocock's process. Where the process
calls for one next step, the Idea's sheet recommends it, with a one-line reason from Matt's
guidance. Where the process truly forks, the sheet doesn't pick: it shows each option with the
driver that decides it, so the Owner chooses without remembering the framework. Moving
anywhere stays possible (ADR 0009). Retro stays optional.

## Considered Options

- **A Stage-wide switch: "this Stage forks".** Dropped: it can't say that Build's one Route, to
  an optional Retro, is neither recommended nor a fork, and it splits a Route's meaning from the
  Route.
- **Reasons as fixed product text keyed by Stage name.** Dropped: a renamed Stage or a Route of
  the Owner's own would lose them, and he edits every other part of a Route in Settings.
- **A Button per option at a fork.** Dropped: Grill forks four ways, past the design language's
  "two or three" for a Button each, and four equal Buttons read as four primaries.
- **A Combobox at a fork.** Dropped: it hides the drivers, which are the point.
- **A Route carries a reason and may be the Stage's suggested Route; a Stage with none suggested
  and two or more Routes is a fork.** Chosen.

## Decision

- **A Route** gains `reason`, one line ("" when none), and `suggested`, at most one per Stage:
  marking one unmarks the Stage's other. Both are edited in Settings: a Reason Input under the
  Route's name, and Suggest this Route or Stop suggesting in its More menu.
- **A suggested Route** shows first, as the sheet's default Button when no row above holds the
  default, with "Suggested:" and its reason in the quiet line under it. The next Route shows as
  an outline Button with its reason; the rest stay in Move to.
- **A Fork** (two or more Routes, none suggested) shows a RadioGroup of up to five options, each
  the Route's words with its driver under it, none picked, and one Button, disabled until a pick,
  that then names the picked Route. A sixth option and on go to Move to.
- **One Route, not suggested** shows as before, with its reason, except a Route into Retro:
  Retro is optional (#892), so that Route is never the sheet's default, an outline Button with
  its "Optional:" line, and a Build or Implement sheet has no default among its Moves.
- **Under a Route's Button**, one more line, 44 characters at most, says why the Move carries on the conversation or
  starts fresh, from the target Stage's policy and Matt's phase boundaries (#896): Grill, Spec
  and Tickets carry on, Retro carries on the build it reviews, a build and a Stage that answers
  one question start fresh, and past the context line it says to compact first. Carrying on a
  running Session, that same line holds its context fill and Compact first, so a Button carries
  two quiet lines at most. It is product
  text keyed by the default Stages' names; a Stage of the Owner's own gets its policy's plain
  words.
- **Move to** puts a Route's reason at the head of its quiet line. **The Flow picker** shows each
  Flow's description, now its driver, in its rows and the picked Flow's under the trigger.
- **The defaults** follow Matt's guidance: Chart, Prototype, Research, Decide, Spec and Retro
  suggest one Route; Grill, Wayfind, Triage and Diagnose fork; Build's and Implement's Route to
  Retro says it is optional; Tickets' Route to Build and the Ticket rows' Build are the two ways
  to work the tickets.
- **Existing installs**, by one migration that changes only what is still as shipped: the two
  columns are added; a Route matched by its Stage's, its own and its target's shipped names takes
  its reason and mark; a Flow description still as shipped takes its driver.

## Consequences

- A Stage of the Owner's own with two or more Routes and none suggested is a fork: its next step
  is a pick and a press, until he suggests one.
- The board is unchanged: a fork is how the sheet shows a Stage's Routes, not a kind of Route.
- The words are the Owner's to change, so a later change to the defaults reaches only Routes and
  Flows still as shipped, as every default change since ADR 0009.
