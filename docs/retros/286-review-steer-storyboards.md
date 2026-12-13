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
- One as built was written from what the code was assumed to do: Storyboard 9 said a chip
  dropped on Done stayed where it was, but `dropOn` already finishes it through the same
  AlertDialog, so its gap named two tickets for work that was done. Its real gap is where the
  drop lands (a folded fold), now #366's.
- The track was interrupted after its last commit, before it pushed, so a second session
  finished it from the worktree and the notes it left.
- The outside review ADR 0048 asks for needs a fresh-context sub-agent, which neither session
  could start. It ran twice as a stand-in: the builder's own pass, then the finishing session's,
  from a fresh read of the Storyboards, the two docs and the walk's pictures (it built none of
  it, but had seen the builder's notes). Both are said so on the PR; a fresh-context pass is
  still owed.

**What review found**

- Two last steps (6 and 9) said "None" for their primary action; each now names the moved chip,
  where the Owner's next step starts.
- A Child Idea's Route was written as `Finish`; Decide's Route is named `Decided`.
- "Blocked" for an Idea that waits on an issue; the words are now "waits on" (the glossary
  keeps blocked out of the Owner's words).
- The finishing session's outside review: Move to was a Select of seventeen items and growing,
  which the guide's row gives to a Combobox (fixed, and #254's proposal changed with it);
  Storyboard 7 ended in the Session, so its last step didn't show the chip arriving on its line
  (a step 5 now does); a Session left running for a Done Idea was called still Live, where the
  glossary marks it Finished (fixed, and #366 corrected); the Done fold's height had no timing
  (now `close`, rule 1's exception); Add decision's place with the Children open at three times
  their number is answered in Storyboard 8.

**UX drift:** none in code; the Storyboards record where today's screens drift from the design
language, each with its ticket (three new: #365, #366, #367; #366 and #254 corrected after the outside review).

**Did the docs drift?** No docs: Storyboards are records for whoever builds k-factory. The
branch and worktree go with the merge.

**Change**

- Before drafting a step's components, read its §2 guide rows, including the ones that say "Not
  used".
- Before writing "today it doesn't" in an as built, find the code path or the walk's picture
  that shows it.
- Judge every Select's set at three times its size against the guide's "past about ten" line,
  not only against "can grow".
