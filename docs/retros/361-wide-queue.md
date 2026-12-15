# Retro: ticket 361, from a wide screen the Idea queue spans the board and its Add field shows a title whole (this PR)

**Went well**

- Small and in one component: ticket 259 had already made the phone's queue a well with the form
  under the chips, so the wide board now takes the same well. Only the chips' container (a grid
  of cells at least 14rem wide, in place of one column) and the form's width differ.
- The fold kept working in rows without a second list: its older chips open into the same grid
  (the fold's content is `display: contents` there), so they take the cells before the newest
  five and glide as before.

**Went badly**

- The first run of the new spec waited two minutes for a Metro line that wasn't drawn: a new
  Workspace's Flows are all empty, folded under **Empty Flows** (ticket 500). The spec opens that
  row first now (the test was wrong, not the app).

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the wide branch of `IdeaQueue` was a second layout (Divergent Change: every change
  to the queue had two places to go). It is one layout with two class names now, and the doc
  comment says which differs and why. No new prop.
- Spec: each criterion has its test: at 1280 px the queue spans the board above the lines and
  the field is at least 20rem with `Drop an Idea…` and a typical title measured whole; an Idea
  added there lands in the first row, fading in, with no layout shift; `e2e/drag.spec.ts`
  drags from the queue to a Stage at 1280 px; Storyboard 10's walk passes at its budget. The walk
  is a phone walk, so the wide branch is held by its own spec, named in the Storyboard.

**Findings that affect real use:** none to file.

**Did the UX drift?** No. Add Idea stays the board's one default Button, under its list (§3.8).

**Did the way through drift?** No: 2 taps from the board, as on a phone.

**Did the docs drift?** The design language's queue rule, the guide's Capture page and
Storyboard 10 (its wide-screen branch as built, its gap closed) change with this PR; #361 leaves
the order.

**Cleared up with the merge:** the branch and its worktree go with the merge.

**One change for next time:** when a spec on a new Workspace looks for a Metro line, open
**Empty Flows** first, or give an Idea a Flow.
