# Retro: issue 400, Up from a Session goes to its Idea's sheet (this PR)

**Went well**

- The triage clash (#173 against #262 and #263) settled from the docs alone: #173's own
  Storyboard note already said the Storyboard wins, and Storyboard 2 names the sheet. The grill
  record (`docs/grills/2026-12-13-addresses-and-back.md`) turned #173 into a spec with six
  tickets, and moved #262's, #263's, #186's and #258's blocked-by edges to the slice each needs.
- One general rule in the route module (each entry records the address it was opened from; Up
  goes back to it or takes the entry's place) gave Up and the Exited notice's Close the same path,
  and lets a sheet's Close go back after an Up put it in place.

**Went badly**

- The first acceptance line said "a Session opened by a drag on the board", a path that doesn't
  exist: a drop on the board stays on the board (#94). It was written from the old ticket text,
  not the code. Reworded before the build, with the real cases: a link, Home, another Session's
  page.
- Seven phone specs went Up from a Session and then tapped the chip; each now finds the sheet
  open. They are the history this change meant to cut, and the specs read better for it.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: no hard violations. Judgement calls: the `{from: "board"}` mark now overlaps the
  opened-from record; kept, since ADR 0044 documents the marks and folding them in widens the
  diff. The TopBar's arrow is still labelled "Back" where Storyboard 2 says "Up"; that is #262's.
- Spec: Carry on from a Session's page leaves the old Session's page in history, so after Up,
  Back from the sheet can return to a closed Session, against Storyboard 11; filed as #405.

**UX drift:** a rule the docs didn't have: which place is each place's parent. Design language
§3.1 now lists them, and says Up never grows history.

**Way through:** Storyboard 2's Up and Storyboard 5's step 3 now read as built; no step or tap
added (Up from a Session is one tap to the sheet, where it was one tap to the board plus a tap on
the chip).

**Did the docs drift?** The guide's Intervene page said Close goes to the board; fixed here, with
the Answer page saying where Up and Back go. The Storyboards' "as built" rows for swipe down were
already wrong (no swipe exists); #404 corrects them. The branch and worktree go with the merge.

**Change**

- An acceptance line that names how the Owner reaches a place is checked against the code before
  the Red test is written, so the test exercises a path that exists.
