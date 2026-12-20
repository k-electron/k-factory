# Retro: a Route's reason and its suggestion are edited in Settings (issue 897)

## What happened

Ticket C of spec #894 (grill `2026-12-20-suggested-choices`, ADR 0072): the reasons and the
suggested mark #895 shipped are now the Owner's to change in a Stage's editor, and a Flow's line
in Settings is labelled as when to pick it. Built test first, on #895's branch: a Red commit with
a failing test for each acceptance criterion, then Green.

## Change

- **A Route row** in a Stage's editor: a reason Input under its name ("When to take it, in one
  line"), a saved text like the name (`useSavedText`, held on the Device while the Host is away).
  `heldEdits` gains the Route's `reason` field.
- **The Route's More** leads with Suggest this Route, or Stop suggesting on the suggested one,
  `Star` / `StarOff`, saving at once; the store already takes the mark off the Stage's other.
  The suggested row has a quiet line, "Suggested: an Idea here offers it first", fading in, and
  the reason Input is described by it.
- **A Flow's line** is labelled "{Flow} · When to pick it".
- Docs: the guide's Configure page, Storyboard 16 (steps 2 and 3, the trigger, the budget), the
  design language's §2 (the Owner edits the stance) and §1.7's icon table, with the Design page's
  table.

## Notes

- The Host's half of the first two criteria (a change with `suggested: true` clears the other,
  a reason saves) shipped with #895 and its API test, so the test that failed first here is the
  client's: a held reason saves as `{ reason }`.
- The fork e2e checks only what holds in both looks: nothing on Spec's sheet says Suggested and
  both Routes are still offered. Once #896's RadioGroup merges, it can check "Pick the next
  step" as well.
- Two `routes-settings` tests read a row's one textbox and its three menu items; they now name
  the textbox and list Suggest this Route first.
- The docs pictures of the Idea sheet differ from #895's sheet change; Settings' and the Stage
  editor's pictures don't. `docs/screenshots` is untouched: #898 retakes them.
- UX drift: none. One more Input per Route row, a quiet line on one row, and one menu item; no
  Badge or colour marks the suggestion.
