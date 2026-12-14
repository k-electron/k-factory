# Retro: ticket 367, an Idea at a Stage with no Session yet offers Start Session as its sheet's one primary action (this PR)

**Went well**

- #257's fold and #454's Session row left one empty place: the row an Idea with no Session
  doesn't have. A second row, `FirstSessionRow`, fills it with the same ground and shape, and the
  Routes step back with the same `sessionFirst` that #354 added, so the default rule stayed one
  line.
- "Under {parent}" reused the sheet's own `onOpenIdea`, the Children rows' way in, so the content
  crosses over and Back returns with no new navigation code.

**Went badly**

- Started on #257's branch before #257 merged, to keep the pipeline full; that costs a merge of
  main once #257 lands, and this PR's diff reads against #257 until then.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the row's ground, radius and padding match `SessionRow`, so the two read as one
  place; the link keeps a modified click for a new tab, as `followLink` does.
- Spec: Start Session is the child's only default and in a 390 px phone's first screen; it lands
  in Decide's Session with its Prompt typed in; "Under Search" opens the parent's sheet and Back
  returns; an Idea whose Session exited keeps Carry on. The Storyboard 8 walk still stops at the
  added child, since following it waits on #255; its gap rows for this step are gone.

**Findings that affect real use:** none new.
