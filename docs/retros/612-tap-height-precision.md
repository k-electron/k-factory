# Retro: ticket 612, a control's 44 px target is measured to a hundredth of a pixel (this PR)

**Went well**

- The CI log gave the cause in one number: `Received: 43.999969482421875`, 3e-5 px short of
  44 on a Pixel 7's 2.625 pixel ratio. The Storyboard walk had met the same float dust in
  ticket 434 and allows for it in `WHOLLY`, so the fix had a precedent.
- The check now lives in one place, `e2e/tap.ts`, and a unit test holds both its sides: the
  dust reads as 44, and a control a hundredth of a pixel short still reads short. The same test
  fails if a spec goes back to comparing a bare 44.

**Went badly**

- The flake failed the e2e job of two PRs (#611 and #614) and cost each a re-run, the one
  re-run the rules allow. #612 was filed after the first; fixing it before the next PR went to
  CI would have saved the second.
- Nineteen checks in twelve specs compared a measured length with a bare 44. Only the Answer
  chip's has failed so far, but each could, so each moved to `tapLength` here rather than one
  at a time as they fail.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: test code only. `tapLength` and `TAP_TARGET` are named for what they measure; the
  module's doc comment names the ticket, as the e2e helpers' do. The one width check
  (`notice-anatomy-phone`) goes through the same helper. CONTRIBUTING's e2e section says how a
  target is checked.
- Spec: the ticket asks to "compare the height with a tolerance of a hundredth of a pixel".
  Rounding to a hundredth does that; a control with no box reads 0 and fails, as `undefined`
  did before, so nothing the check guards is loosened.

**Findings that affect real use:** none. The app's controls were 44 px all along; the check
read float dust from a transform.
