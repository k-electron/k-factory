# 41. Actions that need the Host wait for it, and say so in their own box

Design language §3.3 says that while the Host can't be reached, "actions that need the Host say so beside them". Ticket 171 (ADR 0040) built the Host notice, but every action stayed live and, once tapped, failed on its own with a Callout (§3.10). Ticket 215, found in 171's review, builds §3.3's line, and this records the calls the build made.

## Decision

- **When.** Exactly while the Host notice shows, its second of grace included, so a blip as a phone wakes turns nothing off and the line never disagrees with the notice. Everything comes back the moment the notice goes.
- **Which actions.** Each control whose action is a request to the Host: Moves (Routes, the Stage picker, dragging a chip), adding (an Idea, a decision, a Stage, a Route, a Workspace), Start Session, Send, Carry on, Close and Stop, Delete and Remove, Finish, reordering, Save to a branch, and every save in a Stage's editor (ticket 181 replaced the Stage's Save with saving each edit on its own). What only this Device does stays live: opening a sheet or a page, the view switch, Appearance, typing into a field. A field's draft carried into the terminal on a view switch stays in the field.
- **Off, not hidden.** The control keeps its place and its words and is disabled, as a busy control is (§3.4). What is shown stays (§3.3).
- **The line, in the control's own box.** Its words rise a few pixels and "Waits for the Host" fades in under them, at the caption size, inside the box. Nothing around it moves (§1.6, rule 3) and only transform and opacity animate (rule 1); the words leave at `close`. A control that says it this way is at least 9 rem wide from the start, so the line fits without the box growing. The line is also the control's accessible description, so a screen reader hears it on the control.
- **Where there is no room in the box.** An icon button's icon fades into `ServerOff`, the Host notice's icon (§1.7), and its description is the line. Beside a field, the line sits at the field's end, over the field's own space, and is the description of the field's Add (the board's Idea queue). Under the Reading view, Send's line is the field's note, laid over the conversation's foot as the Waiting note is: "Sending waits for the Host."
- **A Stage's editor.** Its choices (the Session policy, the Launch options) are off, the policy's legend row saying it at its end; a Launch option, a third of a row, swaps its chevron for `ServerOff` as an icon button does. Its text fields stay live for typing and say at the end of their label's row that their save waits. Text left while waiting is held, not sent to fail, and saved once the Host is back, since there is no Save to press later; until then it keeps the held text over a newer saved value, the same last-edit-wins as while typing.
- **A chip on the board** isn't picked up while the Host is lost, and its description says "Waits for the Host" in place of how to pick it up. A tap still opens its sheet.
- **One component.** `web/src/components/HostWait.tsx`: `HostButton` for a Button, `HostSelectTrigger` for a picker whose choice is a change, too narrow for the words, so only its icon says it waits, `HostDialogAction` for a confirmation's answer, `WaitingBeside` for a field's Add, `WaitingAtLabel` for a field or choice that saves on its own, and `useHostWait` for the rest.

## Considered Options

- **A line under each control.** What the ticket first pictured, and the usual web answer, but the line would push everything under it down as the Host is lost, which §1.6 rule 3 forbids. Keeping a line's space under every control, all the time, for a rare state, is the gap spec 203 turned down for Callouts.
- **A line floating at the control**, as a Callout does. A Callout is situational feedback about something the Owner just did (§3.10); this is a lasting state, and an Idea's sheet would sprout one float per Route.
- **One line per place**, such as the Host notice saying "Adding, moving and saving wait for it". §3.3 asks for the words beside the actions, and the notice sits away from most of them.
- **The control's words replaced by the line.** It fits every box, but the Owner would no longer see which Route is which while waiting.
- **Leaving actions live and failing each with a Callout.** What ticket 215 replaces: a tap that can only fail is a promise the page can't keep (principle 21).

## Consequences

- §3.3's offline line now says how; §3.4 gains the off-while-waiting control beside the busy one; §3.2's Host row names it.
- Other fields that save on their own (an Idea's title, notes and Issue, names, a Workspace's Overrides) still save on blur, and a save while the Host is lost fails with a Callout that keeps the text. Saving them once the Host is back needs a rule for an edit another Device made meanwhile; that is ticket 226, and ADR 0050 decides it.
- While the Host notice shows it lies over the top of the page, so on a phone it can cover the board's Add field and its line; that placement is ADR 0040's, and ticket 227 makes what it covers reachable.
