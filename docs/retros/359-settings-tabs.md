# Retro: #359, Settings opens in two tabs, Pipeline and k-factory (this PR)

Storyboards 16 and 17, step 2. Settings was one page about 2,600 px tall on a phone. Appearance
and the Version sat three screens down, under 14 Stages and the Flows' lines. Now there are two
line Tabs. **Pipeline** holds the Stages and the Flows. **k-factory** holds Appearance, the
Version, Plan usage and the way to the Design page, all in the first screen. The tab is in the
address (`/settings?tab=pipeline` or `?tab=k-factory`), and picking one is a step of its own, so
the phone's Back returns to the tab before. With no tab in the address, the Device opens the
one picked last (design language 3.9). Home's failed-Update notice and the Design page's Up both
land on the k-factory tab.

**Went well**

- Flow tabs (ticket 241) already had an underline that slides by transform. It moved to its
  own `TabUnderline` component, and Settings' tabs draw it in `foreground`.
- `stepWithin` (ticket 401) already made a tab its own history step, so the phone's Back
  returns to the tab before with no new code.

**Went badly**

- The work sat in a stash for a day, and `git stash` doesn't keep untracked files, so the new
  `settingsTab.ts` and `TabUnderline.tsx` were lost. Both were rebuilt from the patch and main's
  Flow tabs. Untracked files need `git stash -u` or a commit.
- Main moved a long way under the branch: issue 176's notice, issue 547's Back handling and the
  iPhone runs. Eight files conflicted. The notice still went to `/settings` until the merge; it
  now names the k-factory tab.
- Six specs still expected every section on one page (Stages after Back from Design, Appearance
  beside Stages). A `grep` for `name: "Stages"` across e2e found them.

**What review found** (two passes, one after the other, because I have no subagent tool)

- Standards: the device value follows 3.9 (a `k-factory.` key, versioned). The underline keeps to
  transform and opacity. No `#N` in web/src comments. The new screenshot pins the Version it
  shows, so the picture doesn't change with every commit.
- Spec: each acceptance criterion has its phone e2e in `settings-tabs-phone.spec.ts`: the
  k-factory tab's first screen, no layout shift on a switch, the Device's tab and a link's tab,
  and no filled Button on Pipeline. Storyboards 16, 17 and 18 walk at their budgets.

**UX drift:** a tab switch fades the new panel in at `open`; the old one goes at once (Radix
unmounts it). Storyboards 17 and 18 now say so, rather than designing a fade-out nobody would
see under the fade-in.

**Did the docs drift?** The guide's Open Settings shows both tabs, with a new k-factory picture.
Storyboards 16, 17 and 18 move step 2 to as built and drop the #359 gap rows. Storyboard 18's walk
is a tap longer (the k-factory tab), as it designed. Design language 3.1 names the address, and
3.9 lists the tab.

**Change**

- Commit work in progress before switching away, never stash it, so new files survive.

**Order:** #359 leaves the order. Issue 540 had its second sighting on PR 562, so it moves to first, ahead of #262, for a real fix.

## What the gate found

- iPhone: Storyboard 16's walk tapped Spec's row, the seventh of 14. The phone runs in an iPhone
  14's 664 px first screen, and under the tabs that holds six rows of 74 px, so Spec's was cut at
  the edge. The walk still needs its row wholly in the first screen; it now fixes Grill's, the
  first Stage, and the Storyboard says why.
- iPhone: a Delete Workspace spec pushed a board onto history straight after opening `/settings`.
  Settings then named its tab in place of the bare address, and in WebKit that replace landed on
  the board's new entry. The spec now waits for `?tab=pipeline` first. The window is a few
  milliseconds long, so the Owner can't step away inside it.
- iPhone: done-colour's Done-ring test tapped the Done fold straight after closing the Idea sheet,
  and the tap opened nothing: issue 553's third sighting, in a spec this PR doesn't touch. As
  done-phone already does, it now waits for the board to rest after Close. The helper moved to
  `e2e/session.ts`, so both specs share it. Issue 553 stays open for the app's side, and a tap
  during the close keeps its own test.
