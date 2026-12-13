# Retro: issue 337, the Pipeline line's long-frame check timed the page's start (this PR)

**Went well**

- A throwaway probe listed each long frame with what ran in it and when the first Stop rose.
  Under load the longest frames came before anything moved: the bundle's first run and the
  page's first render. The check read every frame buffered since the page opened, so on a busy
  GitHub runner it timed the app's start and failed about one run in two (105 to 153 ms).
- Holding the page's start up for 150 ms, as a loaded runner does, made the old check fail
  every time with the CI message; counting from the line's first entrance for the 700 ms the
  draw-in takes made it pass 40 of 40 in two runs side by side. A 150 ms task during the rise
  still fails it, so the bound still catches a draw-in that blocks.

**Went badly**

- The check was written to its ticket's words ("long frames under 100 ms" on first draw)
  without the rule's ("while something moves"), and passed on an idle box. The decoration
  check had already learnt to count from the page's first draw (issue 321); nothing carried
  that over.

**What review found**

- See the PR's Review section.

**UX drift:** none; a test only.

**Did the docs drift?** The design language's rule 10 now says the e2e block is recorded while
the motion runs, not from the page's start. The branch and worktree go with the merge.

**Change**

- A long-frame check starts its count at the motion it is about (its first animation start, or
  `longestBlockDuring` around the act), never with `buffered: true` from the page's load.
