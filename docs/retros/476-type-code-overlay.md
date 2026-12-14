# Retro: issue 476, no text under 12 px, one code-block style, the terminal's font from its token, one overlay (this PR)

Third ticket of #182, grilled with #183 in `docs/grills/2026-12-13-colour-and-components.md`
(questions 2, 7, 8 and 9).

**Went well**

- Each rule is a source scan, so the tests are cheap and hold the rule from now on: an arbitrary
  text size under 12 px fails the theme test; the code block is one selector list naming both
  `.code-block` and `.markdown pre`, so the two can't drift; the terminal must read
  `--font-mono` and name no font of its own.
- The terminal's font helper takes the token's stack and gives the font, the fallback (the same
  stack without its first family) and the probe, so ADR 0021's wait-for-the-font still works and
  the list lives in one place.

**Went badly**

- `--font-mono` sits in `@theme inline`; the built CSS had to be checked to be sure the variable
  reaches the page for `getComputedStyle` to read (it does, as the Markdown code already used it).

**What review found** (two passes, one after the other, each from a fresh read of the diff; no
sub-agent tool here)

- Standards: nothing hard. Kept: the overlay is set once in the light rule, not again in dark,
  since its value is the same in both and every token is set in the light rule (§1.1). The Sheet's
  own overlay still named black at 50%, left for #404's Drawer to take the token. #404 merged
  (PR #485) with its Drawer's backdrop on black at 50% too, so the merge of main gave the Sheet
  and the Drawer the token here, test first, and the test now holds all four overlays.
- Spec: every criterion met. The count Badge grows from 16 to 20 px to hold Caption, as the grill
  said; inline code takes the 6 px radius too (question 8).

**UX drift:** none left; design language §1.1 says the overlay's value and §1.2 the code block.

**Way through:** no tap budget moves; no Storyboard listed these gaps.

**Did the docs drift?** Design language §1.1 and §1.2 change here, and the docs screenshots that
show a stop's count are made again. The branch and worktree go with the merge.

**Change**

- When a ticket leaves a piece to another ticket, say so on that ticket too, so the hand-over is
  not lost if the other merges first.

- When code reads a CSS variable at run time, check the built CSS for it in the same step as the
  test, not after.

**After the merge of main (Flow tabs that fit, ticket 499):** CI went red on
`needs-you-phone`: the Wayfinder tab, with its Bell in words, was no longer drawn on a Pixel 7.
The count's pill had grown from 16 px to 20 px with its 12 px figure, and the phone's Flow tabs
keep only the tabs that fit, so two Flows with words no longer fit beside More. The figure stays
at Caption size in a 16 px pill (leading none), and each tab's side padding goes from 6 px to
4 px, which gives the second tab room again. Not a flake: it failed the same way every time.

- When a change makes a control wider, run the specs of every row that measures what fits.
