# UX principles

How k-factory shows things. Every spec and ticket that touches the UI checks against these. They
sit under `PRINCIPLES.md`: where they meet, the Owner's twelve win. The research behind each one,
with its sources, is in `docs/research/ux-philosophy.md` (#162).

k-factory is used from a phone, in short visits, to supervise agents that run for a long time.
So the Owner should tell at a glance what needs them, and never wonder whether something
happened.

1. **Every fact has one home, picked by how long it stays true.** The result of an action sits
   next to that action until the next one or a dismiss. State that holds for a while lives in the
   page's own frame (the TopBar, its status line, the chip, the Idea sheet) for as long as it is
   true. What happened goes in History. No toasts.
2. **Interruption matches urgency, on four levels.** Ambient: always on and quiet. Glanceable: an
   icon or count on the thing. Notice: an `Alert` in the page until it is resolved or dismissed.
   Blocking: an `AlertDialog`, only for a choice that must be made now or can't be undone. A
   notice is for work that has stopped or a fact the Owner must act on.
3. **Status sits on the thing, and rolls up.** Whatever a Session needs shows on its chip, then on
   its Flow tab, its Workspace card and the page title, so nothing has to be opened to find it.
4. **Show what the agent is doing; never act silently.** Every Session shows its state, every Move
   says what it will do and History says what it did, and a Prompt is typed but never sent
   (ADR 0006).
5. **Calm by default.** Neutral while all is well. Colour carries meaning only, appears only when a
   value crosses a line, and always comes with words or an icon.
6. **Nothing fails silently.** An error appears next to its cause, in plain words, keeps what the
   Owner typed, and offers a way forward.
7. **Reversible over confirmed.** Confirm only what can't be undone; the dialog names the item and
   the consequence, and its buttons say what they do. A Move needs no confirmation: a Move back
   undoes it.
8. **Feedback within the response-time limits.** Under 0.1 s the result is the feedback; up to 1 s,
   nothing extra or the result shown at once; 1 to 10 s, a spinner where the result will appear;
   past 10 s, say what is happening and let the Owner leave.
9. **Degrade; don't disappear.** When the Host or GitHub can't be reached, the page says so and how
   old its data is, and keeps working. What the Owner typed is kept.
10. **Two levels of detail at most.** The chip opens the sheet; a turn unfolds its tools; a meter
    opens a popover.
11. **Designed for the thumb.** Main actions within reach, at the bottom or middle of the screen;
    44 px for main controls and never under 24 px; the whole row is the target; every gesture
    also has a visible tap.
12. **The URL is the record.** Opening a sheet adds a history entry, so the phone's Back closes it,
    and a sheet can be linked. Sheets never stack.
13. **One name per thing.** `GLOSSARY.md` is the UI's vocabulary: the same thing gets the same
    label and icon everywhere.
14. **Motion explains a change.** Never decoration, and it stops under reduced motion.
15. **Accessible by construction, to WCAG 2.2 AA.** A status change reaches a screen reader through
    `role="status"` without taking focus, and only when it matters to where the Owner is.

## Where each kind of information lives

| Information                      | Lifetime                           | Attention                                       | Carried by                                                                                      |
| -------------------------------- | ---------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Session Waiting or Bell          | Until answered or seen             | Glanceable, rolled up                           | Icon and words on the chip; count on the Flow tab, Workspace card and TopBar; page title prefix |
| Session Exited or Stopped        | Until carried on or closed         | Ambient on the chip; one notice on its own page | Chip state; one `Alert` with Carry on and Close                                                 |
| Terminal reconnecting            | Seconds                            | Ambient                                         | `Badge` with a spinner, `role="status"`                                                         |
| Host or event stream unreachable | While it lasts                     | Notice, not dismissible                         | Warning `Alert` under the TopBar, with the data's age                                           |
| GitHub read status               | While it lasts                     | Ambient; attention colour on trouble            | Status line under the TopBar                                                                    |
| A failed action                  | Until the next action or a dismiss | Notice, beside the control                      | `ErrorAlert`, input kept                                                                        |
| An action that worked            | None                               | None                                            | The result itself                                                                               |
| Loading, 1 to 10 s               | Seconds                            | Ambient                                         | `Spinner` or `Skeleton` in place                                                                |
| An irreversible choice           | A moment                           | Blocking                                        | `AlertDialog` naming the item                                                                   |
| Context fill, per Session        | Changes each turn                  | Ambient; glanceable past its line               | Meter in the Session TopBar and the Idea sheet; `Popover` for detail                            |
| Plan usage, account-wide         | Changes each turn                  | Ambient; notice when work is limited            | Meter on the Home and Workspace TopBars; Settings; `Alert` at the limit                         |
| A failed Update                  | Until the next good Update         | Notice on Home                                  | Warning `Alert`                                                                                 |
| Moves, Session opens, endings    | For good                           | On request                                      | History in the Idea sheet                                                                       |

At most one notice shows at a time in a place; the most urgent wins and the rest wait their turn.
