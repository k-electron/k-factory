# Retro: ticket 300, the guide's Review, Steer and Capture pages (this PR)

**Went well**

- The fake GitHub repo already seeds sub-issues, blocked-by links and wayfinder children, so the
  Tickets and Child Ideas pictures come from the same seed as the board, with no new fixture.
- The orphan check made the Red commit again: four pictures, no page.

**Went badly**

- The first Routes picture was cut off on the right. An Idea's sheet scrolls sideways on a phone
  when a History row's Session is carried on, because the row's time can't shrink (ticket 341).
  The scene now uses an Idea started from the queue, and the spec fails if a sheet it pictures
  scrolls sideways.
- History shows each time as the Host's clock read it, not the spec's fixed clock, so a picture
  of it would change on every run. The Review page describes History in words instead.

**What review found:** the first Capture page said Claude reads an Idea's notes when it starts,
and grouped Triage with Diagnose as Flows for bugs. Notes become the Issue's body, and nothing
puts them in a Prompt; Triage is for an Issue someone else opened. The page now says what the
code does and quotes the Flows' own hints.

**UX drift:** none in this PR; ticket 341 records the sheet's sideways scroll.

**Did the docs drift?** No: the pages describe today's screens, and the pictures fail when those
change.

**Change**

- Before picturing a screen, check that everything on it is drawn from the spec's seed and clock.
