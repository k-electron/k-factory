# Retro: ticket 814, a Session's views are Chat and TUI, switched by a floating pill (this PR)

**Went well**

- The grill started from what the Owner is doing, not from the band on screen: the views are
  named for what they are (a chat with Claude Code, and its own TUI), and the switch is a rare
  tap because the choice is kept per Device, so it no longer earns a full row on every screen.
- Old addresses and stored choices (`?view=reading`, `?view=terminal`) still open the same view,
  so links in Issues and the Owner's bookmarks keep working.
- Moving the pill under a notice by transform, from a ResizeObserver, kept the page's layout
  shift at zero, which the Waiting test measures.

**Went badly**

- The first reduced-motion design hid the glide with `duration-0`, which the motion test bans
  (ADR 0029); it cross-fades at the close timing now. The rule was in the docs; reading the
  motion rules before writing the reduced-motion path would have caught it.
- The rename touched many storyboards, which the first pass missed: the old words survived in
  as-built columns and elevation rows until review and the outside review.

**What review found** (one pass, both axes, then an outside read of the storyboards)

- Standards: the pill was at the overlay shadow; it is a floating surface (§1.5). Old words in
  the shortcuts list, design language, ADR 0034, the guide and comments.
- Spec: the page's safe area at the bottom was unshaded under the Compose field and key row; a
  shaded spacer carries the foot's shade into it. The Design page's specimen took the V key; it
  has none now.
- Outside review: eleven storyboard lines still put the switch at the foot, called it icon-only,
  or missed that it goes with the keyboard and sits below notices.

**What CI found** (after review, on the phone and iPhone runs)

- The pill sat under the TopBar's own notices (Limited, the Host notice), which overlay the
  page: it now measures those too and moves below the lower one.
- In the Chat view the pill covered a Try again at the top of the turns: a live Session's
  Chat view keeps room at its top now (ADR 0069). The first design only thought of the TUI
  view's top lines.

**Findings that affect real use:** the unshaded strip under the foot on an iPhone, fixed here.

**Did the UX drift?** No new rule: the pill follows the ToggleGroup rule (§2.3) and the
floating level (§1.5). In the TUI view the pill covers the right end of the top lines, which
the grill accepted as the cost of floating (ADR 0069).

**Did the docs drift?** No: README, the guide, its pictures, the walkthrough videos, the
glossary, design language and storyboards change in this PR. The branch and worktree go with
the merge.

**Change**

- None: the motion rule already existed and its test caught the miss.
