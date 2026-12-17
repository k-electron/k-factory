# Retro: a highlighted phone and desktop picture per guide section (#792)

Feature work, grill route ([grill](../grills/2026-12-17-walkthroughs-and-guide-pictures.md)).

## What happened

The guide showed 19 phone pictures, unmarked, and nothing on a desktop. Now 40 of its sections
open on a pair, phone and desktop side by side, with the feature the section is about in a
spotlight the test draws: a blue ring and a dimmed page around it. The README keeps its three
plain phone pictures, light and dark. Every picture is still a visual baseline in
`e2e/docs-screenshots.spec.ts`, so a screen that changes fails until its pictures are made again.

## What went well

- The desktop pictures found #794, a Waiting chip whose title broke after every letter, fixed
  first in its own PR.
- Reusing the e2e helpers (Move to, sheets, Flows) kept most scenes to a few lines.

## What went wrong

- Twenty-eight scenes failed on the first run from guessed locators. Reading the error
  context's snapshot fixed them in one pass; guessing names costs a run.
- The Not applied scene raced the board's own push of its notes. It now syncs before GitHub
  goes silent, as `settle-not-applied-phone.spec.ts` does.
- The keyboard drag scene pressed the arrow before the drag sensor listened, under load only.
  It now waits for "Picked up", as `drag-keyboard.spec.ts` does.
- The drag picture on a phone was 236 KB with the page dimmed. A scene can now be cropped to
  the part it shows, which kept the 200 KB limit as it was.

## What to keep in mind

- Copy timing from the spec that already owns a behaviour before inventing a wait.
- A spotlight on the original chip during a drag points at the wrong thing: highlight what the
  reader looks at, the lifted chip and its label.

## After CI

- The desktop pictures of the board differed from GitHub CI by 392 to 798 pixels on every run, while the phone pictures matched. The board's Flow line at the desktop's single pixel density draws its edges a little differently from machine to machine, as the terminal's letters do. Those ten scenes now take 1500 pixels on desktop, the allowance the terminal already has; a changed label or a moved chip differs by thousands, so a real change still fails.
- The iPhone job also failed once in the sheet's slide-in timing test, which this change does not touch.
