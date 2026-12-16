# 683: the Idea sheet rests only once it has arrived

## Went well

- The trace added for this issue named the cause on its first iPhone run: the sheet dropped its slide's transform after two or three frames, at about 70 px, and jumped.
- Base UI decides an open has finished once the popup lists no running animation. Hiding the slide from that list for the sheet's first 100 ms reproduces the jump in Chromium, so this fix has a Red.

## Went badly

- The first look blamed the sections rising inside the sheet; the trace showed the sheet itself moving.

- The first CI run caught a gap: resting on `transitionend` let a task run between the slide's end and the rest, so the docs screenshot of the Stage editor saw the sections' rise start after it had waited for stillness. The rest now commits inside the event, as Base UI's own finish does.

## What review found (two passes)

- Standards: one small function waits on the slide's own end; the sheet's popup is shared through context rather than looked up in the document, so a child's sheet can't be mistaken for its parent's.
- Spec: the sheet still rests with neither transform nor layer once it has arrived (issue 540), and with reduced motion, where it doesn't slide, it rests at once.

## Findings that affect real use

- On a busy iPhone the Idea sheet could stop its slide early and jump the last part of the way, or draw one frame far below. Fixed.

## Did the UX drift?

- No. The slide is the same; it now always finishes.

## Did the docs drift?

- No.

## Change

- None.
