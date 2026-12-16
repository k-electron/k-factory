# Retro: issue 560, a reply landed out of view after a scroll to the end (this PR)

**Went well**

- The Owner's rule for flakes, a best guess from a phone, found a real cause. WebKit reports a
  scroll a frame or more late (k-bench's #315). When a turn landed before the scroll to the end
  was reported, the Reading view judged "at the end" against the content with the new turn
  already in it, so it read the Owner as a turn's height short of the end and kept their old
  place. The reply then landed out of view, as on GitHub CI.
- A new spec holds the scroll's report back, as a slow browser does, and lands a turn. It failed
  on the old code with the same "viewport ratio 0" that CI saw, on the phone project in Chromium,
  and passes now.

**Went badly**

- The earlier look at this issue said `keepPlace` already covered an unreported scroll. It
  covered the place, but judged the end with the new turn counted, and it missed a second path:
  after a reported scroll of the Owner's, nothing was noted, so a later unreported one went
  unseen. Both paths are fixed and both are in the spec.

**What review found:** the 55 Reading view specs pass on the phone project, and the desktop specs that open it; the new
spec passes ten times over; lint, both typechecks and the follow and transcript unit tests pass.

**Findings that affect real use:** yes. On an iPhone, scrolling back to the end just as Claude
Code wrote could leave the Reading view no longer following, with the new reply below the
screen until the Owner scrolled again. It now follows.

**Did the UX drift?** No: the view follows at the end, as ticket 234 says.

**Did the docs drift?** No.

**Change**

- A place kept by the view is judged against the end as it stood before the change, and every
  reported scroll of the Owner's is noted, so a late report can't hide where they went.
