# 734: a tap outside a layer over the phone's sheet closes only that layer

## Went well

- The sheet already left Escape to an open Select, menu or Dialog over it, so the fix extends one
  rule rather than adding a new one.

## Went badly

- No reproduction. On Chromium a tap on the Dialog's backdrop and a tap beside its open Runs on
  list each close only the top layer, with or without the fix. A first "Red" failed only because
  the open Dialog hides the sheet from the accessibility tree; the test now finds the sheet by its
  slot while the Dialog is open.
- So the fix answers the likeliest WebKit path (an open Select takes the page's presses, so a tap
  beside it lands on the page's root, in no layer, and the sheet read it as its own), not a proven
  one. The two new tests run on WebKit in CI; if #734's failure comes back, it reopens.

## Review

- Small, tightly defined fix: one self-review, no separate Standards and Spec passes. The only
  wider effect: while a layer drawn outside the sheet is open, no outside press closes the sheet.
  The layer closes first, as Escape already did.

## Findings that affect real use

- On iPhone, a stray tap while the New decision Dialog or its list was open could close the Idea
  sheet under it too. Now only the top layer closes.

## Did the UX drift?

- No: one layer closes per tap, as one per Back and one per Escape already did.

## Did the docs drift?

- No.
