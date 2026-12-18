# Retro: rows fix problems in place, one hover, busy everywhere (ticket 840)

## What happened

Home's Needs you row for a Session that Exited or Stopped by itself said so in words and sent
the Owner to the Session's page for Carry on. Hover came in three strengths (`accent`, `/50`,
`/40`) and a row had no answer under a finger unless it also took `decor-press`. Busy had the
3.4 face on most controls, but Skills setup's Set up and Not now, Close Session in the Session's
More and the pickers that act (Move to, a Stage's place) showed nothing while their request ran,
and a text button's Spinner stood before its leading icon, not in its place.

## Change

- `RowProblem` in `ListRow.tsx`: the row's state as a Dense ghost trigger over the row's target,
  opening a Popover with why in one line and its one fix. The Needs you row for an ended Session
  uses it with Carry on (outline, as the row's own action stays Home's one default), and keeps
  Open Session at its end. Design language 2.1 lets a Popover hold one fix; 2.4 names the
  pattern and the trailing slot's rule.
- One hover: the `pressable` utility, `accent` on hover and on a press at the `hover` timing. Item's
  link and button rows, Needs you's rows, the Meter's trigger and ButtonCard take it; the `/50`
  and `/40` values go, and Needs you's rows drop `decor-press` for the colour.
  `test/hover.test.ts` fails on another hover colour or a row's own `hover:bg-accent`.
- Busy: WaitingWords, now both text faces of HostButton, puts the Spinner in a leading icon's
  place, or before the words where there is none.
  `HostComboboxTrigger` takes `busy` and fades its chevron into the Spinner. Close Session's busy
  turns the Session's More into the Spinner (`WaitingIcon`, now exported). Skills setup's buttons
  are HostButtons. The Design page draws its busy buttons with HostButton, not by hand, and an
  ended row with its Popover.

## Notes

- Net lines in `web/src`: +81 (148 added, 67 removed), not the grill's −5; it was +146 before
  a tightening pass cut doc comments to a line where one would do, folded the busy words into
  WaitingWords (HostButton's line-beside face had its own copy) and let RowProblem take the
  Popover's own props. What stays is what the ticket asked for: `RowProblem` (about 25), the
  ended row's fix (about 22), the picker's busy (about 10), More's busy (about 7), `pressable`
  (4) and the Design page's ended row (about 15). The hover values and the hand-made busy faces
  were a line each, so little was there to delete.
- The grill asked for NeedsYou and HostWait unit tests. The repo renders no component under
  Vitest (the root typecheck has no JSX and the tests have no `@` alias), so those checks are
  browser tests: the Popover in `home-needs-you-phone`, the leading icon and the picker in
  `slow-shows-phone`. The Spinner turns, so its box is compared with the icon's by its centre.
- The trigger is Dense (32 px on a phone) and pulled into the title's line (`-my-1.5`), so the
  ended row keeps the row's height; the grill's "as tall as the row" would have made it taller
  than the Waiting rows around it.
- With no exit code or signal, the Popover says "Exited by itself.", since the ending's words are
  empty then and "ended" is a word the glossary avoids.
- Skills setup's Set up and Not now now keep the room HostButton keeps for "Waits for the Host"
  (`min-w-36`), so Set up is wider in the notice; the two guide pictures were retaken.
- The ghost trigger's hover is `accent` on a row that is `accent` too, so on a mouse only the
  cursor says it is a second control. A phone, the first screen, isn't affected; dropped.
- UX drift: none beyond the calls above. Way through: Storyboard 1 gains a move, Exited then
  Carry on, two taps without leaving Home. Docs drift: design language 1.4, 1.5, 2.1, 2.4 and
  3.4, Storyboard 1, ADR 0070 and the skills-setup pictures in this change.
- WebKit isn't available on the build box, so no iPhone check of `:active` was added: it couldn't
  be seen to fail first. The press colour is held by `test/hover.test.ts` and the Owner's phone.

## For ADR 0070

- A row's fixable problem is a Popover from its state, and `pressable` is the one hover; both
  lines are in the ADR.
