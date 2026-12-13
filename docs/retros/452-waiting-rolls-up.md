# Retro: issue 452, Waiting and Bell show in words on their Flow tab and Workspace card (this PR)

First ticket of #172, grilled in `docs/grills/2026-12-13-waiting-rolls-up.md`.

**Went well**

- Storyboards 1 and 3 already drew the as-designed card line and tab words, so the grill only
  had to settle what they left open (Sessions not Ideas, the Bell's words, the opening tab, which
  TopBar). The triage's conflict list named nothing for #172; the three neighbours (#177, #258,
  #262) each got a comment instead of a clash.
- `alphaAndBeta`, the walks' world, was exactly the scene the ticket needed: the phone e2e reuses
  it, so the test and the Storyboards walk the same Workspaces.
- One counting module serves the tab, the card and the opening tab, and the next ticket's page
  title (`needsYouCount`).

**Went badly**

- The first Green faded the words in with `decor-appear`. The grill had said "fades as it comes
  and goes", which design language 3.12 forbids for marks and principle 18 for a Waiting
  Session. The Standards review caught it; the grill's question 10 now says no motion.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: hard: `decor-appear` on a count (3.12, "Where it never goes"); fixed test-first,
  the e2e now holds `animation-name: none`. Smell (Duplicated Code): the component and
  `needsYouWords` each listed the kinds and were lined up by index; fixed with
  `needsYouCounts`. A doc comment past the line length; rewrapped.
- Spec: every criterion met. Judgement call left: a wide screen's line headings don't carry
  the words, since every line and its chips are on screen there; the ticket asks for the Flow
  tabs, which only a phone's board has.

**UX drift:** none left: the call the docs didn't cover (the Bell's words) is in 3.8 now.

**Way through:** Storyboard 1's walk drops from 4 taps to 3 and Storyboard 3's from 6 to 5;
both Storyboards' as-built columns, budgets and Gaps follow.

**Did the docs drift?** Design language 3.2 and 3.8, the guide's Check page and six docs
screenshots (home, board in light and dark, add-idea, children, host-lost, each showing the
tab's words or the card's line) change in this PR. The branch and worktree go with the merge.

**Change**

- Before a grill answers "does it move?", read 3.12's "Where it never goes" for the thing that
  moves: a count is a mark.
