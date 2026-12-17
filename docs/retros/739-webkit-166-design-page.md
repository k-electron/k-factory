# Retro: ticket 739, Playwright 1.66's WebKit lays out the Design page at once (this PR)

**Went well**

- Probes on the iPhone run narrowed it step by step, each one timing a single thing in its own
  call so a stuck page still reported: not getComputedStyle, not one part of the page, not
  style, not fonts, `:has()`, container queries or motion. Every layout of the Design page took
  about 4 s, and with CSS grid off it took 0 ms.
- The cause was in the app: the page's stacks were one-column grids nested up to seven deep.
  They are flex columns now, which lay out the same (both stretch their children across), and
  the real multi-column grids stay. No check was loosened; every iPhone and phone shard passes
  on 1.66.
- The guide's pictures came out unchanged, which shows the change kept the page's look.

**Went badly**

- Eight probe rounds on CI. The first rounds measured counts and parts, which assumed one slow
  spot; timing a whole layout with a feature off, as the later rounds did, would have found it
  in two or three.
- A probe that timed everything in one call hung past its timeout and reported nothing; each
  later probe gave every step its own call and cap.

**Findings that affect real use:** a newer Safari on the Owner's iPhone may have drawn the
Design page as slowly, since it is WebKit too (not checked on a phone); it lays out at once now.

**Did the UX drift?** No: the page looks the same.

**Did the docs drift?** No: no picture changed. The roadmap drops #739. This PR also adds to
retro 814 what CI found after its review.

**Change**

- When a WebKit-only slowness shows on CI, probe by turning features off across the whole page
  first, before bisecting parts.
