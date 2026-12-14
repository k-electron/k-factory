# Retro: ticket 468, an Idea sheet's content slides when a child or Recover takes its place (this PR)

**Went well**

- The design was already written: design language 1.6 rule 5 and ADR 0033 say a sheet that
  shows another thing in its place is a view change inside it, and Storyboards 8 and 12 drew the
  step. No grill was needed; the work was to build what the rule says.
- It is one View Transition, like a page change, but only the sheet's scrolling body, its title
  and its Close are captured. The page behind is drawn live, so the board under a phone's sheet
  and the sheet's own edge never move, and nothing else needed to know about it.
- The recorder of View Transitions moved out of the page-change spec into
  `e2e/view-transitions.ts`, so both specs read transitions the same way.

**Went badly**

- The sections of a child's sheet rose in again under the slide, two motions for one step. Its
  opening flag lived inside the part that is remade for each Idea; it now lives one level up, so
  only opening the sheet starts the rise. Its own Red test was written after the slide's, once
  the first green run showed it.
- The wide screen's Sheet scrolled as a whole, Close and edge included, so it couldn't slide its
  content alone. It now scrolls inside, as the phone's sheet does (ticket 191). The desktop e2e
  still passes; the slide itself is tested on the phone only.

**What review found** (two passes, one after the other, each from a fresh read of the diff; no
subagent tool here)

- Standards: a doc comment ran past the wrap width; `sheetStep` was exported for no caller and is
  now private to `route.ts`. Kept: the sheet's names are set from script, as a page change's
  shared Idea name is, so the title is shared only where the whole of it shows.
- Spec: every acceptance criterion has a phone e2e: a child forward and Back, Recover and its
  arrow, reduced motion's fade at `close`, and the longest frame under 100 ms. Beyond the ticket:
  the new content starts at its top, and its sections don't rise again.

**Did the UX drift?** No: the motion is the one rule 5 already gives a sheet.

**Did the way through drift?** No: no step or tap changed.

**Did the docs drift?** Storyboards 8 and 12 now say the content slides; the guide doesn't
describe motion.

The worktree and branch are cleared up with the merge.
