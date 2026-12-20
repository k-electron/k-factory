# 11. Step in on a Session: Close it, redirect it, Carry on

The Owner is watching a Session and sees it go wrong (a loop, the wrong file, a plan it shouldn't
follow), or finds it has exited or stopped. The Owner steps in: redirects it with a message,
Closes it, or carries it on. ADR 0048 sets out the parts; the design language
(`docs/design-language.md`) and the UX philosophy (`docs/ux-principles.md`) are the rules each
part answers to.

**Status:** as designed (gaps open). As built was walked on a 390 px phone in light and dark on 13
Dec 2026, at origin/main `8806dc9`, from seeded data.

## The Intent

| Field             | Answer                                                                                                                                                                                                                                                           |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Job               | Intervene                                                                                                                                                                                                                                                        |
| Trigger           | While watching a Session (Storyboard 2) the Owner decides it must change course or stop; or the Session's page says Claude Code has exited or the Session stopped                                                                                                |
| Outcome           | Redirected: the Owner's message is in the conversation and the Session runs on. Closed: the Idea's sheet shows the Session Closed, with Carry on beside it as the undo. Carried on: a new Session runs in view in the same conversation, its Prompt typed        |
| Frequency         | Now and then: a few times a week, more on a bad day                                                                                                                                                                                                              |
| Context           | Phone, mid-Session, often under stress; sometimes at a desk with the Pipeline panel beside the terminal                                                                                                                                                          |
| Cost of a mistake | Very high: work in flight can be lost, and a Session closed by a mis-tap stops the agent. Close is undone by Carry on, which goes on in the same conversation (ADR 0026), so nothing is confirmed (principle 9), but Close sits apart from the frequent controls |
| Lands on          | The Session's page, `/s/:id`, where the Owner watches. The budget is counted from there                                                                                                                                                                          |

An exited or stopped Session is also found from Home: an Idea's Session that ended by itself is
a Needs-you row there, `Exited` or `Stopped` in words, after the Waiting ones, and its Open
Session lands on the Session's page, where its notice offers Carry on and Close Session (ticket
472; Storyboard 1, step 1).

Rescuing a conversation or work that Carry on can't reach is Intent 12
([12-recover.md](12-recover.md)). Answering a Waiting Session is Intent 3, and talking a Stage
through is Intent 4: a redirect uses their Compose field and adds nothing to it.

## The steps

The way through forks at step 1. The main line is **Close it**: steps 1, 2 and 3. **Redirect it**
is one step on the same page; **Carry on** starts from step 1 once the Session has exited or stopped. Each is drawn below.

### Step 1: the Session's page, deciding

| Part                | As built                                                                                                                  | As designed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | The Session's page, `/s/:id`                                                                                              | Same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| First screen        | Same (ticket 262)                                                                                                         | The Session page's TopBar as Storyboard 2 designs it once (ticket 285): Up to the Idea's sheet, the Idea's chip face as its title, the meters, and one More (`Ellipsis`, icon alone, §1.7) at its right end. The Chat view, the view switch (Chat and TUI, in words) floating at the top right under the TopBar, and at the foot the Compose field and Send (Storyboard 2, ADR 0069). Nothing new on the page itself: stepping in is rare, so its controls sit one level down (principle 4)          |
| Primary action      | Send, under the Compose field (Storyboards 3 and 4): the redirect                                                         | Same. Send is this step's primary for **redirect**, the most frequent way to step in                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Actions beside it   | Same (ticket 263)                                                                                                         | More: a ghost icon Button opening a DropdownMenu (§2.1, "Three or more secondary actions on one thing"; 44 px rows on a phone): **Recover…** (DropdownMenuItem, `LifeBuoy`, Intent 12), a DropdownMenuSeparator, then **Close Session** (DropdownMenuItem, `variant="destructive"`, `Square`, at the menu's foot, apart). The view switch: the floating ToggleGroup (Storyboard 2, ADR 0069). A Skills setup Session shows Close Session only. The Idea is the TopBar's Up, not a row (Storyboard 2) |
| Way back            | Same                                                                                                                      | The phone's Back to where the Owner came from; the TopBar's Up to the Idea's sheet over its board (Storyboard 2)                                                                                                                                                                                                                                                                                                                                                                                     |
| Decoration          | The TopBar's gradient hairline; while the Session runs and needs nothing, the Live light travels along it (`decor-light`) | Same. Nothing on More                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Elevation and shade | The page flat; the terminal and Chat view take none (§3.12)                                                               | Same: the Chat view and terminal never take elevation or shade (§3.12). The TopBar as Storyboard 2 designs it                                                                                                                                                                                                                                                                                                                                                                                        |

### Step 2: More, Close Session

| Part                | As built                                                           | As designed                                                                                                                                                                                                                                                    |
| ------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Same (ticket 263)                                                  | The More menu, open over the Session's page, `/s/:id` (a menu is no place of its own)                                                                                                                                                                          |
| First screen        | Same (ticket 263)                                                  | The menu drops from More, under the TopBar's right end: `Recover…`, a Separator, `Close Session` in danger text                                                                                                                                                |
| Primary action      | Same (ticket 263)                                                  | **Close Session**: the action the Owner opened the menu for. Close asks nothing, since Carry on undoes it (principle 9, §3.4), and it sits at the menu's foot after the Separator, apart from the rows above (principle 25, "what destroys apart at the foot") |
| Actions beside it   | Same (ticket 263)                                                  | Recover… (a menu row); Up, still in the TopBar. Escape, a tap outside or the phone's Back closes the menu and changes nothing                                                                                                                                  |
| Way back            | Same (ticket 263)                                                  | Closing the menu                                                                                                                                                                                                                                               |
| Decoration          | Same (ticket 263)                                                  | None: a menu is a float, and §3.12 gives it nothing more                                                                                                                                                                                                       |
| Elevation and shade | The menu at `shadow-floating`, `shade-raised` in dark (ticket 283) | Same                                                                                                                                                                                                                                                           |

ADR 0047's check for the menu: Action, acting on one thing (the Session) in ways other than the
page's purpose. Set: two today (Recover, Close Session), and it grows as the Session page takes
the Idea's other actions (a Move, ticket 263; Add Idea…, Storyboard 20), so More, a DropdownMenu, by the row
"Doing other things to one thing: three or more, or can grow". The page's primary, Send, is not in
it. No empty step: no confirmation of a Close, which Carry on undoes.

### Step 3: Closed, on the Idea's sheet

| Part                | As built                                                                                                                                                                      | As designed                                                                                                                                                                                                                                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | The Idea's sheet over its board, in place of the Session's page (ticket 263)                                                                                                  | The Idea's sheet over its board, `/w/:id/i/:idea`, in place of the Session's page in history, so Back from it closes the sheet onto the board                                                                                                                                                                 |
| First screen        | The sheet's Session row first: `Session at Build · sonnet` with the badge `Closed` after it, and Carry on (#257, ticket 836)                                                  | The sheet's header in the Idea's Flow colour, then its Session row first (as Storyboards 3 and 5 design the sheet, ticket 257): `Session at Build · sonnet` with the badge `Closed` after it (ticket 836), and **Carry on**. Then the Idea's Routes                                                           |
| Primary action      | None: the Idea's first Route, to Retro, is outline, as Retro is optional (#892); the result is the Closed row                                                                 | None of this Intent's: the result is the Closed row (§3.2, "An action that worked: the result itself"). The sheet's one default Button is the Idea's first Route, Storyboard 6's, unless it is optional, as Build's Route to Retro is (#892). Carry on is an outline Button on the row, the undo one tap away |
| Actions beside it   | History's other rows; Carry on on the row, outline (#257)                                                                                                                     | Carry on on the row (Button, outline, `RotateCcw`, §1.7), which opens a new Session in the same conversation (step C below)                                                                                                                                                                                   |
| Way back            | Back closes the sheet onto the board                                                                                                                                          | Same                                                                                                                                                                                                                                                                                                          |
| Decoration          | The sheet's header wash in the Flow's colour                                                                                                                                  | Same; the sections rise in once on the sheet's first draw (§3.12)                                                                                                                                                                                                                                             |
| Elevation and shade | The sheet at `shadow-overlay`, its face `shade-raised` in dark; its header on `shade-band` under the Flow wash; the Session row flat on `shade-band`, a group's ground (#351) | Same                                                                                                                                                                                                                                                                                                          |

### Redirect it: Compose and Send

From step 1, the Owner taps the Compose field, types and taps Send (Storyboard 4 draws the
field). The message lands at the foot of the Chat view in the Owner's bubble and the view
follows it into view (§3.8); the Session runs on, its Live light still travelling. As built and as
designed: the same, 2 taps. A message that wraps grows the field a line, and on Send the field gives
it back by a glide, Go to latest riding on its top edge, moving nothing (§1.6 rules 3 and 4, #428). While Waiting, the question is answered in the terminal (Storyboard 3).

A Session just opened has its Stage's Prompt typed in and unsent (ADR 0006). Until it is sent,
the line over the field says "A Prompt waits; Send adds your words under it.", on one line
like the field's other notes, even on a 360 px phone (#639), and Send sends the Prompt with the redirect under it after a
blank line, never glued onto its end (ticket 668, found by the outside review of #280).

### Carry on: from the Exited or Stopped notice

With `Carry on after a Session stops` on (ADR 0068), the Owner rarely meets this notice for a
Session k-factory saw running: k-factory carries it on by itself, and the new Session's row and
History row say `Carried on by itself after the Session stopped`, with the time, in the muted line
the plan's limit uses. When it kept stopping soon after starting, the notice adds `It kept
stopping soon after starting, so it wasn't carried on again.` after why, and Carry on is the
Owner's, as below.

| Part                | As built                                                                                                                                                                                            | As designed                                                                                                                                                                                                                                                                        |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | The Session's page, `/s/:id`, its notice lying over the top of the Session under the TopBar: it slides in and moves nothing (ticket 190)                                                            | Same                                                                                                                                                                                                                                                                               |
| First screen        | As designed: one notice, its title, why, **Carry on** and **Close Session** for both (ticket 263). Carry on is the page's one default: Send is outline while Claude Code isn't running (ticket 427) | One notice (§3.2: "One Alert with Carry on and Close"): its title (`Claude Code has exited` or `This Session stopped`), why in one line, **Carry on** and **Close Session**, for both. Then the Chat view, with its last words; the view switch floats below the notice (ADR 0069) |
| Primary action      | Carry on (Button, default, `RotateCcw`)                                                                                                                                                             | Same                                                                                                                                                                                                                                                                               |
| Actions beside it   | Close Session (outline) on both, landing as step 3 does; More (ticket 263)                                                                                                                          | Close Session (Button, outline), on both, landing as step 3 does. Also More, as in step 1                                                                                                                                                                                          |
| Way back            | Back                                                                                                                                                                                                | Same                                                                                                                                                                                                                                                                               |
| Decoration          | None: the Live light faded out along the hairline as the Session exited or stopped                                                                                                                  | Same: a page notice is never decorated (§3.12)                                                                                                                                                                                                                                     |
| Elevation and shade | A flat band the page's full width over the top of the Session: no shadow, no shade (ticket 190)                                                                                                     | Same (§1.5, "Page notices stay flat"; ADR 0040)                                                                                                                                                                                                                                    |

Carry on opens a new Session at the same Stage, in the same conversation, with `Carry on where you
stopped. Check the working tree first.` typed in the TUI view and unsent (ADR 0026). The Owner
reads it and sends it: Enter.

## The moves

| From step             | To step     | The Owner's action             | §1.6 rule                                                                                                                                                                                                                                     | Shared element (the thread)                                                                                                                     | As built, if it differs                                                                                                                                                 |
| --------------------- | ----------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1                     | 2           | Taps More                      | The menu appears at `open` and leaves at `close` (the motion tokens); only opacity and transform move (rule 1); nothing on the page shifts (rule 3)                                                                                           | The TopBar and the Idea's title stay put                                                                                                        | Back to the board (rule 5, Back), a chip, the sheet rising at `open`, then a scroll: three crossings, and the Session's title leaves for the chip and the sheet's title |
| 2                     | 3           | Taps Close Session             | Rule 5: a page change, Back, since the Idea is up from its Session: the Session's page slides out and the board with the Idea's sheet slides in, as one View Transition. The Live light first fades out along the hairline at `close` (§3.12) | The Idea's title: the Session page's TopBar title lands as the sheet's title (rule 5's shared element, the Idea's chip and the Session's title) | Same: the sheet crosses over with the board, its header alone, and its sections rise in once the page has crossed (#600, #422)                                          |
| 1 (Exited or Stopped) | new Session | Taps Carry on                  | Rule 5: a page change, Forward, to the new Session's page                                                                                                                                                                                     | The TopBar and the Idea's title stay put: the same Idea, a new Session                                                                          | Same                                                                                                                                                                    |
| 1                     | (redirect)  | Taps Compose, types, taps Send | Rule 4 and §3.8: the message fades in at the end and the list glides up to show it                                                                                                                                                            | The Idea's chip face in the TopBar                                                                                                              | Same                                                                                                                                                                    |

**One thread:** the Idea's title, from the Session's TopBar to the sheet's title as the Session
closes, and the same title over a carried-on Session. **The outcome lands:** the Live light fades
out along the hairline as the Session closes, and the Owner arrives on the Idea's sheet with the
Session's row on top reading `Closed`, Carry on beside it; behind the sheet, the Idea's chip has
lost its Live dot. A carried-on Session lands in view with its Prompt typed, and its Live light
starts once it runs.

## The budget

| Counted from                                   | As built                                               | As designed                  |
| ---------------------------------------------- | ------------------------------------------------------ | ---------------------------- |
| The Session's page, to Close a running Session | 2 taps (More, Close Session; ticket 263)               | 2 taps (More, Close Session) |
| The Session's page, to redirect                | 2 taps (Compose, Send)                                 | 2 taps                       |
| The Exited or Stopped notice, to Carry on      | 2 taps (Carry on, then Enter to send the typed Prompt) | 2 taps                       |
| The Stopped notice, to Close                   | 1 tap (Close Session; ticket 263)                      | 1 tap (Close Session)        |

## The branches

| State       | What the Owner sees, and the way on                                                                                                                                                                                                                                                                                          |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty       | A Session with no turns yet: the Chat view says `Claude Code hasn't written anything yet` and that its turns show there as they land (tickets 440, 184); More and its actions are there all the same                                                                                                                         |
| Loading     | The Session's page draws its TopBar at once (rule 5's first load); More is live from the first frame, since its rows need only the Session's Idea, which is already loaded                                                                                                                                                   |
| Failed      | A Close that fails shows a Callout at More (§3.10), saying why, and the Owner stays on the Session's page. A failed Carry on shows its Callout at Carry on (ticket 170)                                                                                                                                                      |
| Offline     | The Host lost: its notice outranks the Session's own (§3.2), which fades away until the Host answers. Up and More's Recover… stay live (they open places); Close Session is off, its row saying "Waits for the Host" under its words (ADR 0041). Send waits the same way, and what is typed is held on the Device (ADR 0050) |
| Waiting     | The Chat view ends in the question, under the "Waiting for you" notice with Answer in TUI (Storyboard 3); More and Close Session work as on a running Session. Stepping in by answering is Storyboard 3's way through                                                                                                        |
| Wide screen | From 1024 px the Pipeline panel sits beside the Session (as built), its chip of this Idea Selected; a drag there Moves the Idea (Storyboard 6). The TopBar's More is the same, so a phone loses nothing (principle 5). A lost conversation on a wide screen is Storyboard 12's                                               |

## Gaps

None open.

## The walk

`e2e/storyboard-11-step-in-on-a-session.spec.ts` (#291) walks three forks as built on a phone,
light and dark, each named by it: **Redirect it**, the Compose field, a redirect typed (no tap) and
Send, 2 taps. Its redirect wraps, and the field gives the line back on Send by a glide (#428).
**Carry on** (ticket 427), from the Exited notice: Carry on, the page's one default, then the
key row's Enter on the typed Prompt, 2 taps; the old page keeps its notice until the new
Session's page takes its place, and the TopBar names the Idea from the start, so nothing shifts. **Close it**, the main line (ticket 263): More, then Close Session,
landing on the Idea's sheet with its first Route, to Retro, outline since Retro is optional, 2 taps; the move holds §1.6, since a
Session closed from its own page shows no ended notice on the way out. It saves a picture of each step, light and
dark, in the test output folder, never the repo. Ticket 263 moves it to the steps as designed.
