# Retro: small overlays snap, and a press moves rather than shrinks (ticket 849)

## What happened

Menus, a Select's list and the Popover opened at `open`, the 300 ms a sheet takes, so they felt
slow beside the controls they hang from. The Combobox's list wasn't in `index.css`'s overlay
block at all and ran at tw-animate's own 150 ms on `ease`. A press under a finger shrank a card
or chip to 98%, and two menu triggers pressed too. The grill
(`docs/grills/2026-12-19-snap-and-press.md`) ran with an agent standing in for the Owner;
nothing in it was monumental.

## Change

A fifth motion token, `snap`: 150 ms in on Primer's enter curve and 100 ms out on its exit.
The Select's list, the DropdownMenu and its sub-menu, the Popover (the Callout and the Meter's
popover with it) and the Combobox's list take it, on Radix's `data-state` or Base UI's
`data-open` and `data-closed`; the Sheet, Drawer, Dialog and Alert Dialog keep `open` and
`close`. Their fade and zoom from 95% are the registry's own. A press is a 1 px shift down at
`hover` under a coarse pointer, never a scale; More Flows and the Session's More, both menu
triggers, no longer press, and a chip picked up from a press lifts from scale 1. The Design
page plays `snap`.

## Notes

- Net lines in `web/src`: +24 (+59, −35), not the grill's +5. The snap block repeats the
  overlay block's shape with Base UI's attributes beside Radix's, the token is three properties
  with its comment, and the press gained a coarse-pointer duration rule.
- One fix rode along: under reduced motion a closing Combobox list matched the fade-in rule,
  since Base UI marks `data-closed` rather than `data-state="closed"`, so it faded in again as
  it left. Both reduced-motion selectors take `[data-closed]` now.
- The Red commit missed two phone specs that still asked a press for 98%
  (`chip-flair-phone`, `home-flair-phone`); the full phone run caught them and a Fix commit
  moved them to the 1 px shift. The new e2e reads an overlay's opening timing as it shows,
  since Radix first draws a list out of view before its animation applies, and the Select is
  found by its trigger's slot, as the Design page has two controls named Stage.
- Under reduced motion a small overlay fades at `snap`, not `close`: already short, and slower
  than without reduced motion would be backwards.
- UX drift: none; menus answer quicker. Way through: unchanged. Docs drift: design language
  1.5, 1.6 and 3.12, Storyboards 05 and 14, and ADR 0070 were updated here. No guide picture
  changed, as nothing looks different at rest.
- Worth a later look, not filed: whether every Button should press 1 px under a finger.
- The branch and its worktree are removed with the merge.
