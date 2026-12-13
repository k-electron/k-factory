# Retro: More says what needs the Owner under it (#535)

## What changed

On a 390 px iPhone the shown Flow's tab alone fits beside More, so a Bell on a second Flow went
under a closed menu with no sign. `flowTabs` now also returns what needs the Owner under More,
and More's Button shows it in words beside its `Ellipsis` ("1 Bell"), named "More Flows, 1 Bell"
(principle 17; design language 1.7). Found by the iPhone run of `needs-you-phone` in PR #511.

**Calls:** words on More rather than squeezing the tabs further: the tabs were already tight
(ticket 476 gave the count 12 px), and a narrower phone would lose the tab again. More grows by
the words' width only while something under it needs the Owner, and the row measures More as it
already did, so the tabs that fit are worked out against More's real width.

**What went well:** Storyboard 1 and the design language said the fix before the code; the unit
test pins the sum, the e2e test pins what the Owner sees at 390 px.

**What went badly:** ticket 499's tests ran only at the Pixel's 412 px, so the narrower phone the
Owner carries wasn't tried until the iPhone project ran them.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: `flowTabs`' comment ran past 100 columns and `web/src` said "issue 535" where the
  code names tickets as "ticket N"; both fixed. More's width feeds back into what fits, which can
  settle either way when a Bell's tab only just fits; both states are stable and each keeps the
  Bell in sight, so no loop. No Fowler smell added: the sum sits beside the split it sums.
- Spec: both criteria met. With PR #511 merged, the needs-you test runs on the iPhone again,
  untagged, at the Pixel's 412 px (the width it is about), and the new test covers 390 px.

**UX drift:** the design language's More paragraph now says when More carries words.

**Way through:** no step added; the Bell is seen on the board's first screen without a tap.

**Did the docs drift?** Design language 1.7 and Storyboard 1's first screen change here. No
guide page names More. The branch and worktree go with the merge.

**Change**

- A row that keeps only what fits is tested at the narrowest phone we support, 390 px, as well
  as at the Pixel's width.
