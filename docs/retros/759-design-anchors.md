# Retro: issue 759, the Design page goes to a section with the browser's own scrolling (this PR)

**Went well**

- `useGoToSection` (176 lines of glide, cross-fade, landing maths and an end spacer kept by a
  ResizeObserver) is gone, with `goToBy` and its tests. A section link now replaces the address
  and calls `scrollIntoView`; the page's `scroll-smooth` and `scroll-padding-top` do the rest,
  and `motion-reduce:scroll-auto` makes it a jump under reduced motion.
- The part-by-part drawing went with it. The page now draws its three parts in one background
  transition once it has crossed over (`afterPageChange`, as a Workspace's page does), and a
  section picked or an address typed before then lands as the parts draw. That covers issues
  407 and 509 with one effect instead of `drawAll` and `flushSync`.
- Measured on the phone project, 8 opens each: the longest block while the page crosses over
  was 0 to 16 ms before and 0 ms after. Drawing every part inside the crossover, the first
  thing tried, went to 40 to 127 ms, past the 100 ms bound, so that version was dropped.

**Went badly**

- The first cut dropped the end spacer and broke the landing for the last sections: 3.11 can't
  reach the top any more. It now goes as far as the page scrolls, below the bar and in view,
  as a browser's link within a page does. The design language says so.

**What review found:** the Design page's guards pass on phone and desktop (design sections,
specimen, page transitions, Storyboard 18, shades, elevation, decoration, touch targets), with
lint, both typechecks and the unit tests. The glide and cross-fade tests became one test that
the page scrolls itself and moves no content, and one that reduced motion goes there at once.
WebKit runs on GitHub.

**Findings that affect real use:**

- Going far down the page is now a smooth scroll through it rather than a cross-fade. The Owner
  chose that trade.
- The parts finish drawing about a second after the tap that opens the page, later than before
  (about 0.4 s), since they wait for the crossover. They are below the first screen, which
  shows at once, and a pick made sooner still lands.
- Under reduced motion the page jumps to a section. Design language rule 8 now names this as
  the one exception.

**Did the UX drift?** Only as above, by the Owner's choice; the design language 1.6 rule 8 and
3.1 and Storyboard 18 say so.

**Did the docs drift?** Updated in this PR. The branch and worktree go with the merge.

**Change**

- None.
