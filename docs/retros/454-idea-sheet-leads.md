# Retro: tickets 454 and 455, the Idea sheet leads with what its agent did (this PR)

Two of #179's three tickets, built in one PR because both change the sheet's order. The third,
the branch and PR rows (#456), needs the Host to read the PR linked to an Issue and goes on its
own.

**Went well**

- The Storyboards (2, 5, 8, 11, 13) had already drawn the sheet, so the grill
  (`docs/grills/2026-12-13-idea-sheet-leads.md`) was about splitting the work and settling the
  clashes triage flagged (#257's default-Button rule, #363's note, #367's "Under {parent}"),
  not about what to draw.
- The latest reply needed no Host API: the Reading view's Transcript page already carries it.
- The walks held their gaps: Storyboards 2, 3, 5 and 13 failed the moment the Session row and
  the note reached the first screen, which is what told this PR to move them. Storyboard 3's
  walk lost a tap (five to four after the merge with ticket 452).

**Went badly**

- The stagger in the sheet stepped by a section's place in the full list, so absent sections
  left gaps and nine sections would have passed the six-step cap. It now steps over the
  sections there at opening; the flair e2e's delays changed with it.
- A closed child that was never imported as an Idea can't be listed, so Children shows GitHub's
  count over fewer rows. Said in the code and the guide; not a bug to fix here.
- The Transcript follow serves one reader per Device, so the sheet reads the reply again on
  each Session change instead of live. Close enough for "as it lands"; noted as a call.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the Session row and History drew a Session's badges twice (Duplicated Code):
  one `SessionBadges` now. Comments in `web/src` named tickets as `#N`, against the implementer
  brief: reworded. Nothing else hard.
- Spec: both tickets' criteria met. Carry on beside a Closed Session (Storyboard 11 step 3)
  stays with #263 and #257, since a Closed Session can't be carried on as built (GLOSSARY,
  Carry on). The stagger change and `Answer` on a Waiting row are beyond the tickets' words and
  are in the grill.

**UX drift:** none found; the first screen at 390 × 844 holds the Session row's Read more and
the Routes, as Storyboard 5's arithmetic asks after the outside review (#442).

**Way through:** Storyboard 3 is a tap shorter; Storyboards 2 and 5 now reach the reply in one
tap from the board.

**Did the docs drift?** The guide's Review and Intervene pages, the Storyboards' gaps and walks,
§2.3 and §3.9 change in this PR; the sheet's docs screenshots are made again. The branch and
worktree go with the merge.

**Change**

- When a sheet gains sections, run its flair e2e first: the stagger's rules (six steps) are
  easiest to break by adding to the list.
