# Retro: the fresh-context outside reviews of Storyboards 5 to 9 (#286) and 14 to 17 (#288) (this PR)

The reviews ADR 0048 asks for ran after both Storyboard PRs had merged, from the Storyboards, the
two docs and the walk's pictures only. This PR answers their 29 misses the way #376 answered
Storyboard 18's: the as-designed fixes here, the as-built gaps as tickets, two small as-built
fixes in their own PRs (#440, #441).

**Went well**

- Checking each miss against main before acting cut the work: five were already done or wrong.
  Back after Create from New Workspace already goes Home (ticket 402's `replaceRoute`); the
  History's times are fixed (#416); "Price history" is on Small (the walk's picture shows Small's
  tab picked); the sheet fits 390 px with a History Session row (the 341 phone e2e holds it);
  and nothing as built asks before removing a Route.
- Several misses were one gap in the rules, not one per Storyboard. Move to and Override a Stage
  both act on pick: §2 now names "a pick that acts". Two Back misses (the New decision Dialog,
  Finish's AlertDialog) and a third in Storyboard 15 are one rule in §3.1 and one ticket (#435).

**Went badly**

- Storyboards disagreed with each other and nobody had read them side by side: the Session row
  was a card at `shadow-resting` in Storyboards 2 and 5 and flat in 11; Storyboard 5 put a
  default Button on a sheet whose Tickets were open, where 6 and 8 say the next step waits.
- Storyboard 16's Gaps table and #183 asked for Remove Route to ask as Remove Stage does, against
  principle 9, while its step said nothing; the reviewer read the gap row. The row is gone and
  #183 is told.
- The Flow picker's worked example in §2 contradicted §2's own "judge it at three times" rule
  (eight Flows, 24, past ten). The rule wins here; the call is flagged in the PR.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: §3.12's new line on Settings' Tabs read as if the Flow tabs' underline were in
  `foreground` too; reworded. Nothing hard.
- Spec: every miss has an answer in the PR's table: fixed as designed, answered as kept with a
  reason, or a ticket. The sheet's width in WebKit at 390 px isn't checked locally (no WebKit on
  the build box), so it rests on the 341 e2e in Chromium and the iPhone walks on GitHub.

**UX drift:** the reviews found rules the docs didn't hold, now added: nothing stands higher
inside what floats (§1.5), a sheet's own view change (§1.6 rule 5), a pick that acts (§2), a
Dialog's history entry (§3.1), a create form's Button by the view's job (§3.5), a failed Update
as danger (§3.2), two icons (§1.7).

**Way through:** no budget changes. Storyboard 9's Done sheet gains a default Button (Move back to
Retro); Storyboard 5's walk is to hold its first screen at three times its data once built.

**Did the docs drift?** This PR is the docs. The Design page's §1.7 specimen misses the two new
icons, ticketed (#439) with a check against the doc. The branch and worktree go with the merge.

**Change**

- Before a Storyboard PR merges, read every Storyboard that draws the same part (the sheet's
  Session row, its default Button) side by side, not only the one being written.
- A gap row is a design claim: hold it to the principles as hard as a step's cell.
