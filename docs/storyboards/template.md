# NN. The Intent, in the Owner's words

Copy this file to `NN-slug.md` (two digits, the Intent's number in [the index](README.md), then
a slug of its name), keep every heading, and fill each part. ADR 0048 sets out the parts; the
design language (`docs/design-language.md`) and the UX philosophy (`docs/ux-principles.md`) are
the rules each part answers to. Write as built first, walked on a 390 px phone in light and dark,
then as designed. Where the two differ, the gap names its ticket.

**Status:** as built (drawn from the app today) / as designed (gaps open) / built as designed /
not built (a future Storyboard, drawn as designed only).

## The Intent

| Field             | Answer                                                                     |
| ----------------- | -------------------------------------------------------------------------- |
| Job               | One of the seven (ux-principles, Strategy)                                 |
| Trigger           | What prompts the Owner to start                                            |
| Outcome           | The moment it is done, as the Owner sees it                                |
| Frequency         | Many times a day, daily, weekly, rarely, once                              |
| Context           | Phone or desk, one hand or two, mid-Session or away, where the Owner lands |
| Cost of a mistake | What goes wrong on a misread or mis-tap, and whether it undoes             |
| Lands on          | The place the Owner starts from, where the tap budget is counted from      |

## The steps

One section per step, in order. "As built" and "As designed" sit side by side; a row that
doesn't differ says "Same".

### Step 1: its name

| Part                | As built                                                                                                                              | As designed |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Place and address   | Page, sheet, pane, Dialog or view, and its URL                                                                                        |             |
| First screen        | What a 390 px phone shows, top to bottom, before any scroll                                                                           |             |
| Primary action      | The step's one primary action, its words, where it sits, and whether it is the default Button (a rare job's stays quiet, principle 4) |             |
| Actions beside it   | Each: what it does, its guide row (§2), its shadcn component                                                                          |             |
| Way back            | Back, Up or undo, and where it lands                                                                                                  |             |
| Decoration          | The §3.12 building block, or none                                                                                                     |             |
| Elevation and shade | The §1.5 level and shade of each surface on the step                                                                                  |             |

Each action beside the primary is checked by ADR 0047's questions (`docs/agents/ux.md`, UI
choice): the Action, the set and whether it grows, the row, the primary, no empty step.

## The moves

One row per move from a step to the next.

| From step | To step | The Owner's action | §1.6 rule | Shared element (the thread) | As built, if it differs |
| --------- | ------- | ------------------ | --------- | --------------------------- | ----------------------- |
| 1         | 2       |                    |           |                             |                         |

**One thread:** what the Owner acts on (an Idea's chip, title and Flow colour; a Session's
title) stays visibly the same thing from step to step. **The outcome lands:** the last step shows
where the thing went, with what §3.12 already allows.

## The budget

| Counted from | As built | As designed |
| ------------ | -------- | ----------- |
| Lands on     | N taps   | N taps      |

Taps from where the Owner lands to the outcome (principle 12). The Storyboard walk holds this
number: a tap more fails it.

## The branches

| State       | What the Owner sees, and the way on |
| ----------- | ----------------------------------- |
| Empty       |                                     |
| Loading     |                                     |
| Failed      |                                     |
| Offline     | The Host lost (ADR 0040, ADR 0041)  |
| Waiting     |                                     |
| Wide screen | What shows at once from 1024 px     |

## Gaps

| Step | As built | As designed | Ticket |
| ---- | -------- | ----------- | ------ |
|      |          |             | #N     |

A gap with no ticket gets one, filed with its Intent and step.

## The walk

The e2e that walks this Storyboard (`e2e/storyboard-NN-slug.spec.ts`, one `walkStoryboard`
call to `e2e/storyboard.ts`), its budget, and where it saves each step's picture
(`test-results/storyboards/<project>/NN-slug/`, never the repo). A gap that leaves a step's way
on below the first screen is held by the walk too, by its ticket, so closing it moves the
Storyboard to as designed.
