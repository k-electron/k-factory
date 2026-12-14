# Retro: ticket 249, pages cross over with their content rising into place (this PR)

**Went well**

- The change is CSS on the View Transition ticket 189 built: the incoming page's image takes the
  `reveal` duration and curve, and its keyframe adds an 8 px rise to the 3rem slide, up going
  forward and down going back. The TopBar and the Idea's chip keep their own groups, so only the
  content under them rises.
- The page-transitions spec already records every View Transition's animations, so the new
  test reads the incoming image's duration and first frame from it, forward and Back.

**Went badly**

- The theme cross-fade shares the incoming image's selector, so it took the page's 450 ms too, and
  its spec caught it. It now keeps `open`, since a theme switch is no page change.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: see the PR's Review section.
- Spec: every criterion is met by the existing crossover tests (one View Transition, the TopBar
  still, no shift, allowed properties, long frames) and the new one; reduced motion stays the
  fade at `close`, opacity only.

**UX drift:** one call. Back brings the content down 8 px into place, the rise in reverse, as
the slide reverses.

**Way through:** no step changes.

**Did the docs drift?** Design language 1.6 rule 5 and the `reveal` token say the content rises;
Storyboard 18's move into Settings says so too.

**Change**

- When a selector styles more than one kind of View Transition, check each kind's spec, not only
  the one being changed.
