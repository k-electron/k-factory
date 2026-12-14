# Retro: ticket 255, add a decision from one button and a short dialog (this PR)

**Went well**

- Storyboard 8 had already settled the shape, so the grill was skipped (direct): one outline
  `Add decision` under the Children, a "New decision" Dialog with a Select for Runs on (the
  Storyboard's call over the issue's RadioGroup), Back closing it through `useStepHere` as #435's
  Dialogs do, and the title kept as a draft on the Device with `draftsById`, as the Idea and
  Compose drafts are.
- The walk now goes the whole way, board to the child's first Session, in five taps, the budget
  the Storyboard designed.

**Went badly**

- The first walk failed on layout shift: adding the first child grew Progress and pushed the
  fields under it down (0.27), and "1 child is still open" pushed the Routes down too. The
  Storyboard's "makes room by transform" needed the sheet to glide: its sections are now each
  marked for `useGlide`, with the sheet's body as the root, resting while the sections rise.
  That reaches past this ticket's own part of the sheet, so every later change in a sheet's
  height now slides rather than jumps.
- Four docs screenshots changed with the form gone (idea-sheet, idea-start, routes).

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the Dialog follows `CaptureDialog` (top on a phone, `HostButton` submit, Cancel
  outline); the draft store and its forgetting follow `ideaDraft` and `useForgetGoneWorkspaces`;
  no new shared code beyond the glide marks.
- Spec: the sheet shows one outline Button and no form; the Dialog names the parent, opens Runs
  on at Decide with each Flow's line, keeps the typed title on a failure with a Callout at the
  field, and on Back or a reload; the child's row fades in with the Children opened. A sheet's
  one default stays Storyboard 6's.

**Findings that affect real use:** none new.
