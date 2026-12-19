# Retro: a row's fix opens a small dialog, and fill says a row needs fixing (ticket 853)

## What happened

Ticket 840 put a row's problem behind its state: Home's Needs you row for a Session that ended by
itself drew `Exited` or `Stopped` as a Dense ghost trigger opening a Popover anchored to the row,
with why and Carry on, while the row's own button stayed Open Session and the top row's button
was Home's one default whatever it did. A check of a polished dashboard's real code, not its
pictures, found two things done differently there: the fix opens a small centred dialog (a
Drawer on a phone), and a row's button is filled only when the row has a problem to fix. The
grill (`docs/grills/2026-12-19-row-fix-dialog.md`) ran with an agent standing in for the Owner;
nothing in it was monumental.

## Change

- `AppSheetContent small`: the app's one responsive place gains a small size. When wide it is
  `DialogContent`, under the same Radix root, title and description the Sheet uses; on a phone
  the same Drawer, with its WebKit fixes, only as tall as what it holds.
- `RowFix` replaces `RowProblem` and its Popover: the row's own Button, filled, its target the
  whole row, opens the small sheet with the item as title, why, and the fix with any way
  elsewhere beside it.
- Needs you: the ended row ends in `Carry on…`, which opens why, Carry on (default) and Open
  Session (outline), so the Owner can still look first. `Exited` and `Stopped` are words beside
  the title again. The first row to fix is Home's one default and a later one secondary; Answer
  and Open Session only go elsewhere, so they are outline, and with nothing to fix Home has no
  default Button.
- Design language 1.4 loses 840's Dense paragraph (which had also split its table), 2.1's
  Popover row goes back and its Dialog row takes a row's fix, 2.3 names secondary for a later
  fix, 2.4 holds the fill rule and `RowFix`. The Design page draws its ended row with `RowFix`.

## Notes

- Net lines in `web/src`: +60 (122 added, 62 removed), not the grill's +5. Where they went:
  `RowFix` against `RowProblem` +25 (eight of them the AppSheet parts' import, and the dialog
  body that the Popover did not have), the ended row +16 (Open Session in the dialog, its own
  answer hook, and `RowMark`'s words path back), the specimen's row +8 (it now has a trailing
  slot like the real row), `small` +11. The Popover path is gone, not kept beside it.
- No Dialog in the app became a Drawer on a phone before this; the pattern the ticket pointed at
  was `AppSheet`'s Sheet. Since Sheet and Dialog are both Radix's Dialog, one prop on the content
  was enough, and no second Drawer was written.
- The dialog is not a history step, as the Popover wasn't: Carry on leaves Home, and a step
  under it would reopen the dialog on Back.
- The wide check runs in the phone project at 1280 px wide, since the switch is by width; it
  measures the Dialog centred and no wider than 400 px.
- UX drift: Answer stepping back to outline is the visible change on most days; Home's loud thing
  is opening a Workspace (#260). Way through: Storyboard 1's move is `Carry on…`, then Carry on,
  still two taps. Docs drift: design language 1.4, 2.1, 2.3 and 2.4, Storyboard 1, the guide's
  Home paragraph and ADR 0070 in this change; the Home pictures (phone and desktop) and New
  Workspace's desktop picture, where Home shows behind the Dialog, were retaken.

## For ADR 0070

- A row's fix opens from the row's filled Button in a small Dialog, a Drawer on a phone; a row's
  Button is filled when its row has a problem to fix and outline when it only goes elsewhere.
  The line is in the ADR.
