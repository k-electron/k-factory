# Steer

Move an Idea to its next Stage, or start one. You do it daily; a Move never needs confirming,
because a Move back undoes it. The words in bold are defined in the [glossary](../../GLOSSARY.md).

## Read the Metro lines

<p>
  <img alt="A Workspace's board on a phone, the Grill Flow's Metro line in the spotlight: its Stops from Grill to Done, the Routes back drawn as arcs, and an Idea at Grill, Spec and Build" src="../screenshots/metro-phone-light.png" width="250">
  <img alt="A Workspace's board on a desktop, the Grill Flow's Metro line in the spotlight: its Stops from Grill to Done, the Routes back drawn as arcs, and an Idea at Grill, Spec and Build" src="../screenshots/metro-desktop-light.png" width="500">
</p>

Each Flow is one of Matt Pocock's flows, drawn as a **Metro line** in its own colour: its Stages
as stops in order, then **Done**. On a phone the board shows one line at a time; the tabs above
it switch lines and say how many Ideas each has. Each tab is a step of its own: the phone's Back
returns to the line before, and the address keeps the line, so a link opens the board on it.

Only the Flows with work have a tab: an Idea on them that isn't Done, or a Session that needs
you. They fit the screen's width, so you see every Flow with work without scrolling. Every other
Flow is under **More** (`…`) at the end of the row: tap it, then a Flow, to show its line; it has
a tab while you look at it. When more Flows have work than fit, the one you're on keeps its tab,
then a Flow with a Session Waiting, then one with a Bell, then the busiest; the rest wait under
More with their counts.

On a wide screen every line shows, one under another: the Flows with work first, then the empty
ones folded under **Empty Flows**. Tap it to open them; this browser remembers it for each
Workspace.

- An arc beside the line is a Route that skips a stop or goes back; a back one is dashed.
- A Stage on several Flows, like Build or Retro, is an interchange: an Idea keeps its Flow through it.
- The board opens on the Flow an Idea last moved to.

## Take a Route

<p>
  <img alt="An Idea's sheet on a phone at the Spec stage, its Routes in the spotlight: Move to Tickets, suggested with its reason, and Needs more grilling to Grill, each saying why and that it carries the conversation on" src="../screenshots/routes-phone-light.png" width="250">
  <img alt="An Idea's sheet on a desktop at the Spec stage, its Routes in the spotlight: Move to Tickets, suggested with its reason, and Needs more grilling to Grill, each saying why and that it carries the conversation on" src="../screenshots/routes-desktop-light.png" width="500">
</p>

1. Tap the Idea's chip. The top of its sheet offers its Stage's first two **Routes**, each with
   a line on why to take it. Where Matt Pocock's process calls for one step next, that Route
   comes first, in blue, its line starting **Suggested**: from Spec, **Move to Tickets**,
   "Suggested: Cut it into tracer-bullet tickets", which carries the conversation on, then
   **Needs more grilling → Grill**, "If the spec left questions open", to send it back. Any more
   lead **Move to**, under them, with their lines. Where the process forks, the sheet shows
   choice cards instead ([Pick at a fork](#pick-at-a-fork)).
2. Tap one. The Idea moves, and the target Stage's Session opens with its Prompt typed in and
   not sent: a new conversation or the Idea's last one, by the Stage's Session policy. A second
   line under a Route says which, and why, by Matt Pocock's phase boundaries: "Carries on: needs
   this conversation" onto Spec or Tickets ("Carries on: it reviews this build" onto Retro),
   "Fresh: a clean window per build" onto Build, Implement, Diagnose or Triage, and "Fresh: a
   clean window per question" onto Chart, Wayfind, Prototype, Research or Decide. Carrying on a
   running Session, the same line shows its context fill
   ([ADR 0006](../adr/0006-a-move-opens-its-session-with-the-prompt-unsent.md)).
3. When a Route carries on the running Session and its context fill is at 15% or more, that
   line reads "Past your context line: compact first", with **Compact first** beside it,
   ticked. The Move then sends `/compact` with what the
   next Stage needs to keep (the decisions made, the open questions and the Issue), waits for
   Claude Code to finish, and only then types the Stage's Prompt. Untick it to carry on the whole
   conversation as it is. Anything left unsent in Claude Code's input would go with `/compact`,
   so send or clear it first
   ([ADR 0063](../adr/0063-a-move-compacts-a-long-conversation-first.md)).

### Pick at a fork

<p>
  <img alt="The Share sheet Idea on a phone at the Grill stage, Pick the next step in the spotlight: four choice cards, none picked, each with the line that decides it, over a disabled Pick a way button" src="../screenshots/fork-phone-light.png" width="250">
  <img alt="The Share sheet Idea on a desktop at the Grill stage, Pick the next step in the spotlight: four choice cards, none picked, each with the line that decides it, over a disabled Pick a way button" src="../screenshots/fork-desktop-light.png" width="500">
</p>

Grill, Wayfind, Triage and Diagnose suggest nothing, since there the next step is yours to
judge. Their sheet shows **Pick the next step**: each Route as a card, its words and the one line
that decides it, none picked. From Grill: **Move to Spec**, "Too big for one context window: spec
it"; **Needs a prototype**, "A question only running code can answer"; **Too big: chart a map**,
"Way unclear across sessions: chart a map"; and **Small: build it now**, "Fits one context
window: build it here". The button under the cards reads **Pick a way** until you pick one, then
names it, with the lines on why it carries on or starts fresh under it. Tap it to take the
Route. A Stage with more than five such Routes puts the rest in Move to, with their lines.

At Tickets, the Route to Build runs every ticket in one Session. Each open Ticket with nothing
blocking it also has its own **Build**; the line above the Tickets, "Or build one yourself, a
fresh Session each", says it is the other way to work them.

The sheet has one blue button: its Session's **Answer** or **Open Session** while Claude Code
waits for you or works on a turn, **Start Session** at a Stage where the Idea has had no Session
yet, **Move back to {Stage}** on a Done Idea, else the first Route, or at a fork the button
under the cards. A Build or Implement sheet may have none: its one Route, to Retro, is optional,
so it stays outline. To open a Session by hand, with Fresh or
Continue picked yourself, open **Open a Session at {Stage}…** further down the sheet; this
device keeps it open once you have.

On a phone the sheet rises from the bottom; swipe it down, or tap Close, to put it away. A
long sheet fades at its foot while more is below, and the fade clears as you reach its end. A
swipe that starts in the sheet's content scrolls it until it is back at the top
([ADR 0055](../adr/0055-a-phones-sheet-is-shadcns-base-ui-drawer.md)).

An answered question goes back to the grill: Prototype's **Answered → Grill** takes its verdict
there, and so does Research's, first, with its findings; **Finish** under it ends a question that
needs no grilling. Back on Grill, its Prompt reads what came back on the Issue.

A suggestion is never the only way, and Build's and Implement's Route to Retro says it is
optional: an outline button, "Optional: look back once it has merged" under it. Routes are offered first, but any Move is allowed
([ADR 0009](../adr/0009-routes-and-finishing-from-any-stage.md),
[ADR 0072](../adr/0072-a-stage-suggests-its-next-step-or-forks-and-each-route-says-why.md)).
The History keeps the Route's name.

## Move to any Stage

<p>
  <img alt="An Idea's sheet on a phone with Move to open in the spotlight: every Stop of its Flow, what each does with the Session, and the other Flows' Stops below" src="../screenshots/move-to-phone-light.png" width="250">
  <img alt="An Idea's sheet on a desktop with Move to open in the spotlight: every Stop of its Flow, what each does with the Session, and the other Flows' Stops below" src="../screenshots/move-to-desktop-light.png" width="500">
</p>

1. In the sheet, open **Move to**. It lists the Stage's other Routes first, then the Stages on
   the Idea's Flow in order, then the Stages on **Other Flows**, each naming the Flow it goes
   onto, then the **Idea queue** and **Done**. Type to filter it.
2. Pick one: that is the Move, with nothing to confirm. The line under each item says what it
   does, like **Opens a Session** or **Continues the running Session**, after a Route's line on
   why to take it; past 15% of the
   context, **Compacts, then continues the running Session**, as a Route's ticked **Compact
   first** does.
3. The Idea moves there, and if the Stage isn't on its Flow, onto the first Flow that has it.

A queued Idea's sheet keeps **Move to** under its fields, as starting it is the usual step.

## Drag a chip

<p>
  <img alt="The Grill Flow on a phone with Dark mode lifted off Spec over Tickets, the chip and its label, Move to Tickets, in the spotlight" src="../screenshots/drag-phone-light.png" width="250">
  <img alt="The Grill Flow on a desktop with Dark mode lifted off Spec over Tickets, the chip and its label, Move to Tickets, in the spotlight" src="../screenshots/drag-desktop-light.png" width="500">
</p>

The Idea queue says how in one line while it holds a chip.

- **On a phone**, press and hold a chip until it lifts, then drag it to a stop and let go. The
  stops it can reach light up. A quick swipe moves nothing, and a short tap opens the sheet.
- **With a keyboard**, focus a chip, press Space to pick it up, the arrow keys to go stop to
  stop, and Space to drop it; Escape puts it back. A screen reader hears what each drop would
  do.
- Dropping a chip on the **Idea queue** takes it back off the Pipeline.
- A drop that opens a Session takes you to it, with its Prompt typed and unsent, just like a
  Route. Back returns to the board. A drop that opens no Session leaves you on the board.
- A drop that carries on a running Session past 15% of its context compacts it first, as a
  Route's ticked **Compact first** does.

## Build one Ticket on its own

<p>
  <img alt="The Export to CSV sheet on a phone, its Tickets with the button that builds one Ticket on its own in the spotlight" src="../screenshots/build-ticket-phone-light.png" width="250">
  <img alt="The Export to CSV sheet on a desktop, its Tickets with the button that builds one Ticket on its own in the spotlight" src="../screenshots/build-ticket-desktop-light.png" width="500">
</p>

An Idea at Build usually builds all its Tickets in one Session. To build one apart, say to
keep a conversation short or to try a Ticket again:

1. In the sheet's **Tickets**, tap **Build**, the hammer, on the Ticket's row. Only an open
   Ticket that nothing open blocks has it.
2. A fresh Session opens at the Idea's Build Stage, with that Stage's Launch options, in the
   Idea's worktree, and `/implement #<Ticket>` typed in and unsent. Read it and send it.
3. The Idea stays where it is, and its Session row says **for Ticket #N**. A Move still carries
   on the Idea's own conversation, not this one.

## Finish an Idea

<p>
  <img alt="The Finish Dark mode? dialog on a phone, in the spotlight: Finish, Finish and close Sessions, and Keep it at Spec" src="../screenshots/finish-phone-light.png" width="250">
  <img alt="The Finish Dark mode? dialog on a desktop, in the spotlight: Finish, Finish and close Sessions, and Keep it at Spec" src="../screenshots/finish-desktop-light.png" width="500">
</p>

1. From any Stage, pick **Done** in **Move to**, take a Route to Done, like Retro's, or drag
   the chip onto **Done**.
2. If the Idea still has a running Session, k-factory asks first:
   - **Finish** leaves the Session running, marked **Finished**.
   - **Finish and close Sessions** stops them too. A later Move can still continue the
     conversation.
   - **Keep it at {Stage}**, or the phone's Back, changes nothing and leaves the Idea's sheet
     open.
3. The sheet closes, and the Idea's chip lands in **Done** at the end of its line, which opens
   to show it. This device keeps Done open, so the next one lands in view too. Its Issue is
   closed as completed, and it keeps its History.
4. To undo it, tap the chip in Done: its sheet offers **Move back to {Stage}**, the Stage it
   left, as its one blue button. **Move to** still takes it anywhere else.

A merge finishes an Idea by itself. Build, Implement and Diagnose merge their own PR, and once
a PR that closes the Idea's Issue has merged, the next sync puts the Idea in **Done** from the
Stage it was at, so it often never reaches Retro. Retro is optional. To run one, tap the chip
in Done and pick **Retro** in **Move to**: the Issue opens again, and the same conversation
carries on with `/retro` typed in and unsent. Retro's Route to Done finishes it again.
