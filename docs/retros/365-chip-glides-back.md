# Retro: ticket 365, back from a Move's Session, the chip glides from the Stop it left to its new one (this PR)

**Went well**

- No new animation code: the board's glide (`useGlide`) already slides anything that moves
  between two renders. Coming back, the board draws each chip where it last drew it, then, once
  the page has crossed over and no sheet covers it, where it is, and the glide does the rest.
  Reduced motion came with it: the glide fades in what moved.
- The Red spec failed for the right reason first time, and the Green passed 12 of 12 with
  `--repeat-each=4`.
- Kept in memory only (`web/src/drawnPlaces.ts`), so "a reload or a first visit draws it in
  place" needed no code: a new page has nothing remembered.

**Went badly**

- The first Green glided as soon as the sheet left the address, under the sheet still sliding
  away, so the Owner saw only the end of it. The tests passed, since the glide ran; the demo's
  frames showed it. The board now waits until no dialog is drawn (a second at most).

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the remembered places override only where chips are drawn and counted (the queue,
  the Stops, the tabs' counts); the sheet, the tab to open and the drag read the Ideas as they
  are, so a sheet over the arriving board shows the Idea's real Stage. The panel beside a
  Session draws the Ideas where they are and notes nothing, so it can't use up the board's
  glide.
- Spec: each criterion has its test: a Route from the sheet, Up and Close, and the chip slides
  from Review to Retro by transform, once, with no layout shift, and a reload draws it in place;
  a Start from the queue glides onto Grill; reduced motion fades with no travel. Storyboards 6
  and 7's walks pass.

**Findings that affect real use:** none to file.

**Did the UX drift?** No. This is the move the Storyboards designed.

**Did the way through drift?** No: the same taps, with the outcome now shown.

**Did the docs drift?** Storyboards 6 and 7 (step 4 and step 5 as built, their moves, their gaps
closed, their walks' notes) and the design language's rule 4 change with this PR; #365 leaves the
order. The guide doesn't describe board motion.

**Cleared up with the merge:** the branch and its worktree go with the merge.

**One change for next time:** for a motion that plays as something else leaves, look at the
frames, not only the recorded animations: a test can't tell a glide the Owner sees from one
under a sheet.
