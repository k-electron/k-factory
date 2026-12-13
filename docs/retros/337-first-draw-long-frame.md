# Retro: issues 337 and 321, two long-frame checks timed the page's first draw (this PR)

**Went well**

- Throwaway probes listed each long frame with when it ran and when the first thing rose, 70
  runs under load (CPU burners and four to six workers). On both pages the longest frame was the
  page's own: the bundle's first run and the board's first render on the Pipeline, the frame that
  draws the whole Design page (120 to 500 ms under load) on Settings → Design. Each ended before
  anything moved; no frame once the motion ran reached 40 ms.
- Both checks failed for the same reason, a window that opened at the wrong moment. The Pipeline's
  read every frame buffered since the page opened. The decoration's opened when the test saw the
  list attached, which a loaded runner can put inside the draw's frame. One helper,
  `longestBlockFromEntrance`, now counts every frame that ends after the first entrance starts,
  wherever the test's poll lands, and both checks use it.
- Each check now holds its page's first draw up for 150 ms (`holdUpFirstDraw`). The old checks
  failed every time with it (5 of 5 each); the new ones passed 80 of 80 in two runs of 20 side by
  side at a load average near 10. A 150 ms task in the rise's first frame or 200 ms into it still
  fails both, so the 100 ms bound still catches motion that blocks.

**Went badly**

- The Pipeline check was written to its ticket's words ("long frames under 100 ms" on first
  draw) without the rule's ("while something moves"), and passed on an idle box. The decoration
  check had been moved off the tap once already (issue 321's first fix) but kept a window that
  depended on timing, and nothing carried either lesson to the other.
- The session that started this was interrupted, so the 321 half sat as uncommitted probes in a
  second worktree; they were read, summarised here and deleted with that worktree.

**What review found**

- Standards: a hold-up length parameter no caller set, and the Staggered list's selector spelt
  twice; both fixed. Spec: nothing missing; see the PR's Review section.

**UX drift:** none; tests only.

**Did the docs drift?** The design language's rule 10 now says an entrance is counted from its
first frame, with the helper that does it. The branches and worktrees go with the merge.

**Change**

- A long-frame check about motion counts with `longestBlockFromEntrance` (an entrance) or
  `longestBlockDuring` (around an act), never its own `PerformanceObserver`. A source check that
  no spec observes `long-animation-frame` itself would catch the next one; proposed for the next
  PR that touches `e2e/motion.ts`.
