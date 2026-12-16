# 713: a busy phone no longer cuts the sheet's rises short

## Went well

- Main's iPhone run printed which rises were cut and at what progress (0), which pointed straight at the first draw ending before they had run.
- Reading the waiting entrances from the elements (an entrance class, shown, no `animationend` or `animationcancel` yet) doesn't depend on the browser's list of animations, which WebKit fills late under load.

## Went badly

- #704 fixed the same cut by waiting on `document.getAnimations()`, the list #683 had already shown WebKit fills late. The fix should have read the elements from the start.
- The first version of the wait re-checked the list after each listed entrance finished, which loops forever when a list keeps an entrance as running. The unit run spun until stopped. Each listed entrance is now waited for once.

## What review found (two passes)

- Standards: one module-level listener pair, scoped to the entrance classes and their animation names; a cap (5 s) for an entrance that never starts. No sleep in tests; the e2e check waits on `data-rested`.
- Spec: the rises run to their end on a busy phone, and the first-frame tap check measures a sheet that has slid up.

## Findings that affect real use

- Yes: on a busy iPhone the sheet's sections could appear at once instead of rising in. Fixed here.

## Did the UX drift?

- No. The rises are the same; they are no longer cut.

## Did the docs drift?

- No.

## Change

- For a WebKit timing fix, read state from the elements or the app, not from `getAnimations()`.
