# 686: a heading tapped before the page has drawn still lands

## Went well

- The diagnostic added for this issue paid off on its next iPhone sighting: the scroll stopped 62 px short with the content still and the bar stuck, which rules out the glide and the bar and points at the scroll's own limit.
- The miss differs each time (31 px, then 62 px), which a fixed offset such as the bar's height can't explain, but a page that hadn't drawn far enough yet can.

## Went badly

- No Red: a slowed Chromium never tapped before enough of the page had drawn, and the build box can't run WebKit. The fix is a best guess from a busy phone.

## What review found (two passes)

- Standards: the check sits in the one place that already draws the page first for a place not drawn yet.
- Spec: going to a place by tap or by address still lands it under the bar; drawing the whole page happens only when the scroll couldn't reach the place otherwise.

## Findings that affect real use

- On a busy phone, tapping a section's heading on the Design page soon after opening it could stop short of the section. Fixed.

## Did the UX drift?

- No.

## Did the docs drift?

- No.

## Change

- The test now also says how far the page could scroll, and how many sections were drawn, at the moment of the tap.
