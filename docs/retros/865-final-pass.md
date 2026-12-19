# Retro: guide pictures, walkthroughs and the guide catch up with the design study (ticket 865)

## What happened

The design study's cleanup pass (#848 to #858) changed most screens one PR at a time, so CI
skipped the guide pictures until one pass at the end retook them. Locally, `pnpm
docs:screenshots` updates only pictures outside the tolerance, which had kept the small changes
of #830 (corners), #835 (flat cards) and #845 (Title at 16 px), and #850's group labels were never
retaken. The README's walkthroughs were last recorded at #814, before the study.

## Change

- CI checks the guide pictures again: the skip for ticket 865 is gone from
  `e2e/docs-screenshots.spec.ts`; the Linux-only skip stays.
- Every picture retaken with `--update-snapshots=all`: 60 of 86 changed, in 31 of 43 scenes.
  The other 12 scenes came out byte for byte the same. A second run without updating passes on
  phone and desktop; every scene settled first time.
- Both walkthroughs re-recorded; the spec walked as before, so #853's button names broke nothing.
- The guide: Intervene says an ended Session carries on from Home through **Carry on…** and its
  small dialog, and that More turns into a spinner while Close Session runs; Review says History's
  Session rows end in their one state badge; First day names the folder picker's fade and Set
  up's spinner. Check says only Home's top row has a filled button.
- Brought up to main after #851/#852's review fixes, #873 and #874, then retaken again from a
  fresh build: Home (both), capture and new-workspace (desktop) show the Sessions tile, the
  filled first Answer and the flat Add Idea; both walkthroughs re-recorded once more.

## Notes

- Most of the study's behaviour was already in the guide, written by each ticket: Home's quiet
  tiles and the Sessions tile's landing (#851, #852), the sheet's group labels (#850) and the
  fades (#858).
- The Update bar's "Step 2 of 3" (#831) is its value for a screen reader, not words on screen,
  so the guide's "a bar naming each step" stays.
- Look-only changes (#829, #832 to #835, #837, #849, #854 to #857) need no words.
- No scene shows Home's ended row with **Carry on…** or the Sessions tile's landing, as the Home
  seed has no ended Session; a scene for them is optional and wasn't added.
- #833's retro saw desktop board pictures pass locally and fail on CI's runners; watch the first
  CI run.
- UX drift: none. Way through: unchanged. Docs drift: the pictures, walkthroughs and guide pages
  above, in this change.
- Done direct, with no grill.
