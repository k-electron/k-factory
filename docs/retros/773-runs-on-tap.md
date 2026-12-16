# Retro: issue 773, a tap outside the open Runs on list came too soon (this PR)

**Went well**

- Main's run after #771 failed one Add decision check once; the next run on main passed, and the
  spec passes locally every time. The test tapped the page the moment the list's options showed.
  It now waits for the list to finish opening and a frame to draw, as a finger would. No check
  was loosened.

**Went badly**

- No red to reproduce: a busy runner's timing can't be forced locally, so the fix is the Owner's
  phone-and-touch best-guess hardening rule.

**What review found:** the spec passed three times over on the phone project; lint, typecheck
and the roadmap test pass.

**Findings that affect real use:** none; the app is unchanged.

**Did the UX drift?** No.

**Did the docs drift?** The roadmap still named the finished simplification pass as first in line;
it now says it is done, and the order drops its empty heading.

**Change**

- None new: the same rule as issue 762, a motion or a layer is tapped or read once it has arrived.
