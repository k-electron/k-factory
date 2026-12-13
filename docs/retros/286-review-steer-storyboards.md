# Retro: ticket 286, Storyboards for Review and Steer (this PR)

**Went well**

- Walking each Intent as built with a throwaway Playwright script, outside the repo, before
  designing it, found what reading the code would have missed: the Session page names the Stage
  its Session opened at after a carried-on Move, the sheet is 403 px wide on a 390 px phone, and
  a Finish leaves the chip in a folded Done fold.
- Drawing the shared parts once (the sheet's evidence in Storyboard 5, its Moves and the rule for
  its one default Button in 6, its Children in 8) kept the five files from designing the same
  sheet five ways, and Storyboard 2's Session row and TopBar (#285) were referenced, not redrawn.

**Went badly**

- The first draft of Storyboard 9 put a Sonner toast with Move back after Finish; the design
  language doesn't use toasts (§2.2). Reading the guide rows before drafting a step, not after,
  would have caught it.
- The outside review ADR 0048 asks for needs a fresh-context sub-agent, which this track can't
  start, so it ran as the builder's separate pass from a fresh read. It is a stand-in, said so on
  the PR; a fresh-context pass is still owed.

**What review found**

- Two last steps (6 and 9) said "None" for their primary action; each now names the moved chip,
  where the Owner's next step starts.
- A Child Idea's Route was written as `Finish`; Decide's Route is named `Decided`.
- "Blocked" for an Idea that waits on an issue; the words are now "waits on" (the glossary
  keeps blocked out of the Owner's words).

**UX drift:** none in code; the Storyboards record where today's screens drift from the design
language, each with its ticket (three new: #365, #366, #367).

**Did the docs drift?** No docs: Storyboards are records for whoever builds k-factory. The
branch and worktree go with the merge.

**Change**

- Before drafting a step's components, read its §2 guide rows, including the ones that say "Not
  used".
