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

- Under load the Routes picture once showed "Not synced yet": the scene pictured the sheet before
  the stand-in GitHub had the Move. The seed and each scene's Move now wait until every Idea is
  synced.

**What review found:** the first Capture page grouped Triage with Diagnose as Flows for bugs, and
said only loosely where an Idea's notes go. Triage is for an Issue someone else opened; notes
become the Issue's body, and most Flows' first Prompt types them in. The page now says what the
code does and quotes the Flows' own hints. Its Review page called Recover's conversations read
only; each can be carried on, and the page says so.

**UX drift:** none in this PR; ticket 341 records the sheet's sideways scroll.

**Did the docs drift?** No: the pages describe today's screens, and the pictures fail when those
change.

**Change**

- Before picturing a screen, check that everything on it is drawn from the spec's seed and clock.
