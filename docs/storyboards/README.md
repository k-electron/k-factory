# Storyboards

Every Intent (GLOSSARY.md) has a Storyboard before its screens (ADR 0048): the designed way
through it, on a phone first. This is the index of the Intents, by Job (`docs/ux-principles.md`,
Strategy) and most frequent first within each Job, as the grill set them out
(`docs/grills/2026-12-12-intent-storyboards.md`, question 4). The list grows with the product:
every UI change either changes the Storyboard of an Intent here or adds an Intent, and the grill
says which.

Each Storyboard is one file, `NN-slug.md`: the Intent's number in two digits, then a slug of its
name. It follows [the template](template.md). A link below whose file isn't written yet is the
file the Storyboard will have; the ticket beside it draws it. The walk that steps through it on a
phone is `e2e/storyboard-NN-slug.spec.ts`: one call to the walk helper, `e2e/storyboard.ts`,
with the steps and budget of its as-built column. Storyboard 18 is the worked example. A step may
have the Owner type into a field, which is no tap (Storyboard 4's reply), and a walk may land on
a place its setup makes, such as a Workspace's board; the made-up Workspaces, Ideas and Sessions
the Storyboards were walked with are made in `e2e/storyboard-world.ts`. A step's default action
is a Button in its default variant, an AlertDialog's action among them (Storyboard 9's Finish).
Where a move in the way through breaks §1.6, the walk stops at the step before it, and its
Storyboard's walk section names the gap ticket it waits on. Where a Storyboard forks (Storyboard
11's Redirect it and Carry on), each fork is a walk of its own, named by its `way`.

## Intents

| #   | Job       | Intent                                                                                 | Crosses today                                  | Storyboard                                                                 | Drawn in |
| --- | --------- | -------------------------------------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------- | -------- |
| 1   | Check     | Catch up: does anything need me, and what moved since I last looked, across Workspaces | Home, Workspace board                          | [01-catch-up.md](01-catch-up.md)                                           | #285     |
| 2   | Check     | Watch a Session work                                                                   | Workspace board, Idea sheet, Session           | [02-watch-a-session.md](02-watch-a-session.md)                             | #285     |
| 3   | Answer    | Answer a Waiting Session, from noticing it to the Session running again                | Home, board, Idea sheet, Session               | [03-answer-a-waiting-session.md](03-answer-a-waiting-session.md)           | #285     |
| 4   | Answer    | Talk a Stage through: a back and forth of many turns, Grill the example                | Session (Reading view, Compose field)          | [04-talk-a-stage-through.md](04-talk-a-stage-through.md)                   | #285     |
| 5   | Review    | Judge what an agent did: its conversation, Issue, Tickets, branch and PR               | Idea sheet, Session, GitHub                    | [05-judge-what-an-agent-did.md](05-judge-what-an-agent-did.md)             | #286     |
| 6   | Steer     | Move an Idea on: take a Route, Move to any Stage, drag, and land in its Session        | board, Idea sheet, Session                     | [06-move-an-idea-on.md](06-move-an-idea-on.md)                             | #286     |
| 7   | Steer     | Start an Idea on a Flow from the Idea queue                                            | board, Idea sheet, Session                     | [07-start-an-idea.md](07-start-an-idea.md)                                 | #286     |
| 8   | Steer     | Branch off a decision: add a Child Idea and follow it                                  | Idea sheet                                     | [08-branch-off-a-decision.md](08-branch-off-a-decision.md)                 | #286     |
| 9   | Steer     | Finish an Idea, with or without its running Sessions                                   | Idea sheet                                     | [09-finish-an-idea.md](09-finish-an-idea.md)                               | #286     |
| 10  | Capture   | Capture an Idea before it is forgotten                                                 | board only                                     | [10-capture-an-idea.md](10-capture-an-idea.md)                             | #287     |
| 11  | Intervene | Step in on a Session: Close it, redirect it, Carry on                                  | board, Idea sheet, Session                     | [11-step-in-on-a-session.md](11-step-in-on-a-session.md)                   | #287     |
| 12  | Intervene | Recover: rescue a lost conversation or work left in the folder                         | Idea sheet's Recover pane, a past conversation | [12-recover.md](12-recover.md)                                             | #287     |
| 13  | Intervene | Settle what the board and GitHub disagree on (Not applied, Not synced yet)             | Idea sheet, board                              | [13-settle-with-github.md](13-settle-with-github.md)                       | #287     |
| 14  | Configure | Set up a Workspace: pick its folder, create it, run Skills setup                       | Home, New Workspace, Session                   | [14-set-up-a-workspace.md](14-set-up-a-workspace.md)                       | #288     |
| 15  | Configure | Tune a Workspace: rename it, its Overrides, delete it                                  | Workspace settings sheet                       | [15-tune-a-workspace.md](15-tune-a-workspace.md)                           | #288     |
| 16  | Configure | Shape the Pipeline: Stages, Prompts, Routes, the Flows' lines                          | Settings, a Stage's editor                     | [16-shape-the-pipeline.md](16-shape-the-pipeline.md)                       | #288     |
| 17  | Configure | Tune k-factory itself: Appearance, see the Update                                      | Settings                                       | [17-tune-k-factory.md](17-tune-k-factory.md)                               | #288     |
| 18  | Configure | Look over the design language as it renders                                            | the Design page                                | [18-look-over-the-design-language.md](18-look-over-the-design-language.md) | #284     |

## Future Storyboards

Intents not built yet, drawn as designed before any screen for them (the grill's call 3). Each is
marked not built until its screens arrive.

| #   | Job     | Intent                                                      | Why it isn't built                                                         | Storyboard                                                                     | Drawn in |
| --- | ------- | ----------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | -------- |
| 19  | Check   | Be told when something needs me, outside the app            | ux-principles 18 leaves Web Push open                                      | [19-be-told-when-something-needs-me.md](19-be-told-when-something-needs-me.md) | #285     |
| 20  | Capture | Capture an Idea from anywhere, not only a Workspace's board | Home and the capture Dialog over it; from a Session page, the board (#434) | [20-capture-from-anywhere.md](20-capture-from-anywhere.md)                     | #287     |

## Not Intents

Losing the Host, a dropped connection and a failed action are states every Storyboard draws in
its branches (principle 6), not Intents of their own.

## How a Storyboard is held

- **Before its screens.** A Storyboard changes in a spec's first ticket, before any screen it
  draws (ADR 0048, `docs/agents/ux.md`).
- **The frames are the real app.** Its walk steps through it at a phone's size, in WebKit at an
  iPhone's width and in Chromium, holds the tap budget and each step's primary action in the
  first screen, and saves a picture of each step outside the repo.
- **An outside review.** A reviewer that built none of it grades each step from the Storyboard,
  the docs and the pictures alone (`docs/agents/ux.md`, Outside review). A miss blocks.
