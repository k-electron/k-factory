# Retro: ticket 647, Storyboards drop gaps whose tickets had closed (this PR)

**Went well**

- Measuring before writing. A throwaway probe read the Flow list, the GitHub status line, the
  not-applied note and its values in light and dark, so each row says what the app draws, not
  what the code suggests.
- #419's fix had been in since PR #420, so walks 4, 6 and 7 could take their Move into the
  Session at once. Repeated runs (8 each of walks 6 and 7, 6 of walk 4) held still.

**Went badly**

- Six Storyboards listed gaps under four closed tickets (#176, #283, #419) for days. Closing a
  ticket didn't touch the Storyboards that named it, and the walk's check for a closed gap only
  covers what it can see from a step's actions, not levels or a shift.
- No Red commit: everything measured was already built, so the new spec passed from its first
  run. That is this ticket's finding, not a test that can't fail: each check reads a token the
  row names.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the new spec reuses `e2e/elevation.ts` and Storyboard 13's world, as #356's spec
  does; Storyboard 6's step 1 row said one sentence twice, now once.
- Spec: each gap the ticket named is measured and moved to as built; each "Elevation and shade"
  row in Storyboards 6 to 13 that read as designed now says what is built, except Storyboard
  12's step 1 notice, which still waits on a call (its Gaps say so).

**Findings that affect real use:** none to file. Storyboard 13's design put the status line on
`shade-band`; §1.5 has since kept page notices flat and unshaded, and the line is one, so the row
follows §1.5 (a call in the PR).

**Did the UX drift?** No: the app didn't change; the Storyboards caught up with it.
