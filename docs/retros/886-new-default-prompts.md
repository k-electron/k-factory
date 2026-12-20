# Retro: new default Prompts, and Build merges with no Review Stage (ticket 886)

## What happened

Spec #885 set new default Prompts for every Stage, with Build, Implement and Diagnose driving
their work through code review, `/pr`, green CI and a merge, so the Review Stage went (ADR 0071).
This ticket is the defaults a new install starts with; #887 brings an existing install along and
#888 retakes the pictures.

## Change

`pipeline.ts` holds 13 Stages, each Prompt word for word as approved, Grill's Return Prompt as it
was, the lines without Review, three new descriptions, Build and Implement on to Retro, Diagnose's
Fixed to Retro, and Triage's Ready for a human to Grill between its other two. `pipeline.test`
holds the whole Prompt table; `flows.test` and `api.test` take the new Routes, and Build's Route
to Retro carries on Build's Session.

## Notes

- Red caught four `api.test` checks of typed Prompts only once the code changed; they went into
  the red commit before green. Next time, grep the tests for each old Prompt's words first.
- Every spec that seeded at Review or edited its Routes moved to a Stage that still has what it
  needs: Build or Retro for a Session, Spec for a named back Route, Triage for three Routes,
  Diagnose for a Route to retarget.
- Net lines in `src`: -9 in `pipeline.ts`.
- UX drift: none. Way through: Storyboard 6 redrawn on Spec (`Move to Tickets`, then
  `Needs more grilling`), still 2 taps. Docs drift: the guide, README alt text, VISION and
  Storyboards changed in this PR; the docs screenshots now differ from the board (fewer stops)
  until #888 retakes them, so their comparison fails until then.
- Built from a settled grill with the red-green loop.
- The branch and its worktree are removed with the merge.
