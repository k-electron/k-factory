# Retro: ticket 404, a phone's sheet closes with a swipe down (this PR)

**Went well**

- The Red tests drove a real finger (CDP touch events), so the swipe, the scroll hand-off and
  the reduced-motion fade are tested as a phone does them, not by calling `onOpenChange`.
- `AppSheet` already stood between the sheets and the Radix Sheet, so moving the phone to a
  Drawer changed one file's insides; the three sheets and the Design page's specimen only moved
  to `AppSheet`'s parts and say nothing about which form they are.
- The Owner's call (a library, as long as it is well regarded, widely used and actively maintained) had a
  ready answer: shadcn's own Base UI style builds its Drawer on `@base-ui/react`, so the copy
  is still a shadcn component and only one component changes library.

**Went badly**

- The ticket waited on the Owner for the dependency, and the track stopped mid-Green once; the
  docs edits sat uncommitted across the stop. They were committed here with the ADR.
- Base UI's Drawer transitions where Radix animates, so three motion specs that listened for
  `animationstart` or `data-state` needed telling about `data-starting-style` and
  `data-ending-style`; one (the reduced-motion fade) missed the Drawer's overlay at first.

- GitHub's first run failed Storyboards 2 and 3 in WebKit, which isn't installed here: Open
  Session and Answer were "in view" at a ratio of 0.9999, a cut that grew with each button's
  width, as WebKit maps a clip through the Drawer's lasting `translate3d` a 64th of a pixel
  short. At rest the sheet now carries no transform and no layer of its own (a Red test pins
  it). The docs' sheet screenshots were retaken: the Drawer's rounded top corners.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: a function named like a constant (`OUTSIDE_THE_SHEET`) and a vague boolean
  (`layers`) renamed; `AppSheetTitle` and `AppSheetDescription` claimed every `h2` and `p`
  prop but passed on two, now typed as what they take. The Drawer's overlay is the Sheet's
  `bg-black/50`: the `overlay` token the #182 grill asks for is not on main yet (#476).
- Spec: all three acceptance criteria hold on a phone; every sheet (an Idea's, Workspace
  settings, a Stage's editor) is the Drawer; the Storyboards' "swipe down" rows are now true.

**UX drift:** none: design language §3.6 drew this; the code now does it.

**Did the docs drift?** Fixed in this PR: CONTRIBUTING (the Drawer comes from `base-nova`, and
the Owner's approval of the dependency), design language §3.6, the guide's Steer page,
Storyboards 4 and 15, and ADR 0055.

**Change**

- A new primitive library brings its own motion model: grep the motion specs for the old
  library's attributes before Green, not after the first red run.
- A panel that stays transformed at rest is a WebKit risk: let motion transform it only while
  it moves.
