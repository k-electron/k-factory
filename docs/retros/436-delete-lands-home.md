# Retro: issue 436, deleting a Workspace lands Home in its place (this PR)

**Went well**

- Design language 3.1 already said it: Home takes the deleted Workspace's entries' place. The
  route module could not see entries behind the current one, so it walks back past every entry
  under `/w/:id` without showing them, and lands on Home, puts Home past the first entry outside
  them, or replaces the first entry the app holds.
- The app sent a gone Workspace's address Home by `navigate` during render, which pushed Home
  whenever the state arrived first, so a delete could push it twice. That case now takes the same
  walk, from an effect, and a Workspace deleted on another Device lands the same way.
- The phone specs record every address the page shows, so a Back that passes through a gone
  address on its way Home fails, where a URL check after the app's redirect would pass.

**Went badly**

- The first Red specs reached two of the walk's three landings; review found the third (Home
  pushed past an entry that isn't Home) untested. Its spec went in Red after the Green and was
  checked against main's build to fail there.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: no hard violations; the render-time `navigate` it replaces was the hazard. Judgement
  call kept: `passGone` both moves history and answers whether the popstate shows anything; it is
  one Back of one walk, and splitting it would scatter the walk's rules.
- Spec: both acceptance specs and the walk pass. Where the entry before the Workspace isn't Home,
  the issue says to replace the current entry with Home; that leaves the board behind it, which
  Back would reach, against the issue's own "never reaches", so Home goes past the first entry
  outside the Workspace instead (a call in the PR). Ticket 435's race note (its follow-up running
  early on a navigation by the app) no longer applies to Delete Workspace, which no longer uses it.

**UX drift:** none: the build now does what 3.1 said.

**Way through:** no tap added; Back from Home after a delete goes where the Workspace was opened
from.

**Did the docs drift?** Storyboard 15's way back and Gaps follow; the guide's Configure page says
Back never opens a deleted Workspace. The branch and worktree go with the merge.

**Change**

- A history walk has a case per kind of entry it can land on; write a spec for each before the
  Green, not only for the ones the issue lists.
