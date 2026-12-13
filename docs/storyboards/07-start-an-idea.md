# 7. Start an Idea on a Flow from the Idea queue

**Status:** as designed (gaps open). As built was walked on a 390 px phone (390 × 844) in light
and dark on 13 Dec 2026: the alpha Workspace's board, with "Offline drafts" in the Idea queue. The
Flow picker and its one Start are #253's, done: its screens are this Storyboard's steps 2 and 3 as built.

## The Intent

| Field             | Answer                                                                                                                                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Job               | Steer                                                                                                                                                                                                           |
| Trigger           | An Idea waits in the Idea queue and the Owner is ready to work on it: right after Capture (Storyboard 10), or picking the next one                                                                              |
| Outcome           | The Idea is on its Flow's first Stop, in its Flow's colour, and the Owner is in its first Session with that Stage's Prompt typed in and unsent; back on the board, its chip is seen arriving on the Flow's line |
| Frequency         | Daily                                                                                                                                                                                                           |
| Context           | A phone, one hand, often just after adding the Idea; the Notes are usually written just before starting, since most first Prompts type them in                                                                  |
| Cost of a mistake | Medium: the wrong Flow starts a conversation the Owner didn't mean, but a Move back to the Idea queue undoes the place and the conversation can be left; so nothing is confirmed (principle 9)                  |
| Lands on          | A Workspace's board (`/w/:id`), where the Idea queue is                                                                                                                                                         |

## The steps

### Step 1: the Idea in the Idea queue

| Part                | As built                                                                                                                                                                                     | As designed                                                                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Workspace page, `/w/:id?flow=`                                                                                                                                                               | Same                                                                                                                    |
| First screen        | TopBar; GitHub's status line; the Idea queue's pill with its count beside Drop an Idea and `+`; the queued Ideas as rows under the field ("Offline drafts"); the Flow tabs and the open line | The Idea queue as Storyboard 10 designs it (#259); its Ideas in order, each a chip with no Flow colour                  |
| Primary action      | Tap the queued Idea: its sheet opens                                                                                                                                                         | Same, at target size (#175)                                                                                             |
| Actions beside it   | Drag the queued Idea onto a Stage's Stop: it starts on the first Flow through that Stage, and the board stays put (#180)                                                                     | The same drag, landing in the Session it opens (#180), the queue saying once that a chip can be held and dragged (#176) |
| Way back            | Up and Back go to Home                                                                                                                                                                       | Same                                                                                                                    |
| Decoration          | Lift and press                                                                                                                                                                               | Same                                                                                                                    |
| Elevation and shade | Rows flat, with a border                                                                                                                                                                     | The queue's chips at `shadow-resting`, on the ground Storyboard 10 gives the Idea queue (#351)                          |

### Step 2: its sheet: pick the Flow, start it

| Part                | As built                                                                                                                                                                                                                                                                                                                                            | As designed                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | The Idea sheet, `/w/:id/i/:idea`                                                                                                                                                                                                                                                                                                                    | Same                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| First screen        | The header in Decor blue ("Offline drafts", "In the Idea queue · alpha"); "Flow", a Select showing Grill's dot and name; `Start Grill →`, a default Button; "Stage", a Select showing "Idea queue", which Moves it too; Title; Notes; Issue as a text field. Below the first screen: "Add a decision", an open form (#255), Recover and Delete Idea | The header as built. Then **Start**: "Flow", the Select, and `Start Grill →`; then the **Notes** (most first Prompts type them in, so they sit right under Start) and the Title; then the Issue row (Storyboard 5, #256). Move to is one level down, under Start, since starting is the job here (#254). Add decision is a Button in the progress part (#255). Delete Idea at the foot; no Recover, since a queued Idea that has never had a Session has nothing to recover (#257) |
| Primary action      | `Start Grill →`, the default Button, under the picker                                                                                                                                                                                                                                                                                               | Same: **Start {Flow}**, naming the Flow picked, in the first screen                                                                                                                                                                                                                                                                                                                                                                                                                |
| Actions beside it   | The Flow Select: each Flow with its dot, name and its line on when to pick it, opening on Grill (#253). The Stage Select, a second way to Move it from the same sheet                                                                                                                                                                               | The Flow Select as built: one of a set that grows (Decide came later), so a Select opening on the likely one, and one Button for the verb (§2, the worked example). Move to, under Start, for an Idea that should go straight to a later Stage (Storyboard 6)                                                                                                                                                                                                                      |
| Way back            | Close, swipe down, or Back                                                                                                                                                                                                                                                                                                                          | Same                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Decoration          | The header's wash in Decor blue (an Idea in the Idea queue has no Flow); the sections rise in                                                                                                                                                                                                                                                       | Same                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Elevation and shade | shadcn's Sheet and Select shadows                                                                                                                                                                                                                                                                                                                   | The sheet at `shadow-overlay`, its header on `shade-band` under the Decor wash; the Flow list at `shadow-floating` (#283, #351)                                                                                                                                                                                                                                                                                                                                                    |

Checked by ADR 0047's questions: one thing (start) to one of a set that grows (the Flows), so a
Select of the Flows and one default Button whose words follow the pick; another Flow is two taps
more. A second picker that also Moves the Idea, shown at the same level, is a second way to do the
same thing on the same screen; it goes one level down.

### Step 3: the Flow's list, open

| Part                | As built                                                                                                       | As designed              |
| ------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Place and address   | The Select's list over the sheet                                                                               | Same                     |
| First screen        | The eight Flows, each its dot, name and line ("Most Ideas: grill, spec, tickets, build, review"), Grill ticked | Same                     |
| Primary action      | Tap a Flow: the list closes and Start's words follow it ("Start Diagnose")                                     | Same                     |
| Actions beside it   | None                                                                                                           | None                     |
| Way back            | Escape, a tap outside or Back: the list closes, the pick unchanged                                             | Same                     |
| Decoration          | None                                                                                                           | None                     |
| Elevation and shade | shadcn's `shadow-md`                                                                                           | `shadow-floating` (#283) |

This step is only for a Flow other than Grill; Grill's start skips it.

### Step 4: its first Session

| Part                | As built                                                                                                                               | As designed                                                                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Place and address   | Session page, `/s/:id`, in the Terminal view, where the Prompt is (§3.9)                                                               | Same                                                                                                                                       |
| First screen        | TopBar: "Offline drafts", "Grill · opus"; the terminal with the Grill Prompt typed in and unsent ("Idea: Offline drafts"); the key row | Storyboard 2's TopBar: the Idea's chip face, now in Grill's colour, and "Grill stage · alpha"; the terminal with the Prompt; the foot band |
| Primary action      | Send the Prompt: ↵ in the key row                                                                                                      | Same                                                                                                                                       |
| Actions beside it   | The view switch (#262)                                                                                                                 | As Storyboard 2 designs them                                                                                                               |
| Way back            | Back returns to the sheet, now "Grill stage", with its Routes                                                                          | Up and Back return to the sheet, now at Grill (#262); closing it is step 5                                                                 |
| Decoration          | The hairline's Live light while it runs                                                                                                | Same                                                                                                                                       |
| Elevation and shade | None                                                                                                                                   | The foot band on `shade-band`; the TopBar and terminal none (§3.12)                                                                        |

### Step 5: back on the board, the chip on its Flow's line

| Part                | As built                                                                                                                                                                | As designed                                                                                                                                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Workspace page, `/w/:id?flow=`, after the sheet closes                                                                                                                  | Same                                                                                                                                                                                                                            |
| First screen        | The board on the tab it was left on, the Idea queue one shorter; on Grill's tab the chip already sits at Grill's first Stop in Grill's colour, nothing to show it moved | The chip **glides from the Idea queue onto Grill's first Stop** as the board comes back into view on Grill's tab, once (§1.6 rule 4), taking Grill's colour as it lands; the queue's count and the Stop's change with it (#365) |
| Primary action      | None for this Intent: it is done                                                                                                                                        | The started chip, at its Stop: it opens its sheet at Grill. The Intent is done; the chip is where the next one starts (Storyboards 5 and 6)                                                                                     |
| Actions beside it   | As step 1                                                                                                                                                               | As step 1                                                                                                                                                                                                                       |
| Way back            | Up to Home                                                                                                                                                              | Same                                                                                                                                                                                                                            |
| Decoration          | None                                                                                                                                                                    | The glide (`decor-glide`, as Storyboard 6's step 4)                                                                                                                                                                             |
| Elevation and shade | Chips flat                                                                                                                                                              | The chip at `shadow-resting` as it glides; a glide is no lift (§1.5)                                                                                                                                                            |

## The moves

| From step | To step | The Owner's action  | §1.6 rule                                                     | Shared element (the thread)                                                                                  | As built, if it differs                               |
| --------- | ------- | ------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| 1         | 2       | Tap the queued Idea | A sheet opens at `open`; no page change (rule 5's last line)  | The Idea's title becomes the sheet's title                                                                   | Same                                                  |
| 2         | 3       | Open Flow           | Its list opens at `open` (rule 2)                             | The picked Flow's dot and name, on the trigger and ticked in the list                                        | Same                                                  |
| 3         | 2       | Tap a Flow          | The list closes at `close`; Start's words change in place     | The Flow's dot and name, now on the trigger and named in Start                                               | Same                                                  |
| 2         | 4       | Start {Flow}        | 5: a Move that opens a Session, one View Transition, forward  | The sheet's title becomes the Session's TopBar title and stays put; the Flow picked is its dot and its Stage | Same, but the TopBar shows no Flow colour             |
| 4         | 5       | Up, then Close      | 5: back; the sheet closes at `close`; then 4: the chip glides | The chip, now in its Flow's colour, gliding from the Idea queue to the first Stop                            | The board is just there, the chip already on its Stop |

**One thread:** the Idea's title goes from the queue to the sheet to the Session's TopBar; the
Flow the Owner picks is one dot and one name from the picker to Start's words to the TopBar's
chip face and the chip's colour on the line. **The outcome lands:** the Session opens with its
first Prompt, and back on the board the chip glides onto its Flow's first Stop.

## The budget

| Counted from | As built                                             | As designed |
| ------------ | ---------------------------------------------------- | ----------- |
| The board    | Grill: 2 taps into its Session. Another Flow: 4 taps | Same        |

## The branches

| State       | What the Owner sees, and the way on                                                                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty       | An empty Idea queue: Storyboard 10's empty state, whose one action adds an Idea. Only one Flow with Stages: no picker, only its Start (as built, #253)                                      |
| Loading     | Start takes a moment: it shows a Spinner after 1 s, the picker off; the page crosses once the Session exists (§3.4)                                                                         |
| Failed      | Start fails: a Callout at Start says why and keeps the pick (§3.10, as built). A Missing Workspace: Start is off and the sheet says its folder is gone                                      |
| Offline     | The Host lost: the flat attention band (ADR 0040); the Flow picker stays live, since picking is the Device's; Start says "Waits for the Host" in its own box (ADR 0041, as built)           |
| Waiting     | Not met: a queued Idea has no Session                                                                                                                                                       |
| Wide screen | From 1024 px the sheet comes from the right over the board, whose every line shows at once; Start lands in the Session with the Pipeline panel beside it, the chip on its Flow's first Stop |

## Gaps

| Step | As built                                                        | As designed                                                  | Ticket |
| ---- | --------------------------------------------------------------- | ------------------------------------------------------------ | ------ |
| 1    | A drop from the queue onto a Stop stays on the board            | It lands in the Session it opens                             | #180   |
| 1    | Nothing says a queued Idea can be dragged                       | The queue says it once                                       | #176   |
| 1    | The queue's rows flat                                           | Its chips at `shadow-resting`                                | #351   |
| 2    | A Stage Select at the same level as Start, also Moving the Idea | Move to one level down, under Start                          | #254   |
| 2    | An open "Add a decision" form in a queued Idea's sheet          | Add decision, one Button and a Dialog                        | #255   |
| 2    | The Issue is a text field                                       | An Issue row that opens it on GitHub                         | #256   |
| 2    | Recover offered on an Idea that never had a Session             | No Recover until there is something to recover               | #257   |
| 3    | The list at shadcn's `shadow-md`                                | `shadow-floating`                                            | #283   |
| 2, 4 | Start now and then redraws the sheet before the page leaves it  | The sheet holds still until the page crosses                 | #419   |
| 4    | No Flow colour on the TopBar                                    | The TopBar shows the chip face in its Flow's colour          | #262   |
| 5    | Back on the board, the chip is just there                       | It glides from the Idea queue to its Flow's first Stop, once | #365   |

## The walk

`e2e/storyboard-07-start-an-idea.spec.ts` (#290) walks it as built on a phone, light and dark:
the queued Idea opens its sheet, whose Flow picker shows Grill and whose `Start Grill` is its one
default Button. One tap to Start. Start into the first Session now and then redraws the sheet
before the page leaves it (#419, its fix in PR #420), so the walk stops at the sheet until #419 is
done; then it takes Start into the Terminal view, 2 taps. The way back waits on #422 and #365.
Each step's picture, light and dark, goes to the test output folder, never the repo.
