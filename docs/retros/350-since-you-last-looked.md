# Retro: issue 350, Home's cards say what moved since you last looked (this PR)

Feature size, so it went through a grill (`docs/grills/2026-12-13-since-you-last-looked.md`,
nine calls, none for the Owner), then Red and Green commits for the counting, the Device's
looks and the card, and a review that reworked half of it.

**Went well**

- Keeping what the Device saw (the Host's own times for the newest Move and Session start, and
  the running Sessions) rather than the Device's clock took the clock skew between phone and Mac
  mini off the table before it could be a bug.
- The counting is one pure module (`web/src/sinceLook.ts`) with unit tests, and the picture only
  draws a "then" state from it, so the card and the glide can't disagree.
- Taking the look after each draw, not on leaving a page, removed the race where Home read the
  board's look before the board had written it.

**Went badly**

- The first build kept live counts on Home, so a count that wrapped could push the picture down,
  and wrote looks even while the phone was locked, so Moves made then never showed. Both broke
  the grill's own intent; review caught them, not the tests. The coming-back-into-view test now
  holds the second.
- Under reduced motion the first build drew the old place for two frames before the cut, a jump
  rule 8 forbids.
- The glide ran under the card's rise and couldn't be seen; it now waits for the rise.

**What review found** (Standards and Spec, each from a fresh read of the diff)

- Fixed: the shifting line, the hidden-page look, the reduced-motion jump, the hidden glide,
  glossary words in lower case, a Move to Done as not planned counted as Done, the old place
  ignoring the Idea's Flow, a copied loop, and two names that said nothing.
- Fixed in the tests: the board's look is proven (a Move seen only on the board leaves no line),
  a refresh from the Host while Home is open adds none, and Storyboard 1's walk is 0 taps.
- Kept: if the Host's clock steps back, a Move stamped before the last look reads as old and
  isn't counted. Rare, and the picture still shows where the Idea is.

**UX drift:** the line follows §1.2's Caption style and §1.6 rules 3, 8 and 11. The rule that
held words a visit was missing from the docs and is now in §3.8.

**Way through:** Storyboard 1's as-built budget drops from 3 taps to 0, and its gap for this
ticket is closed.

**Did the docs drift?** No: design language §3.8 and §3.9, the guide's Check page and
Storyboard 1 change with the code. The home screenshot doesn't change, as the seeded Device has
no look.

**Branch and worktree:** they go with the merge.

**One change for next time:** before review, check every "while the Owner watches" call against
a locked phone and a wrapped line, the two places this one went wrong.
