# Retro: issue 479, one disclosure chevron, one section heading style, one icon for each thing (this PR)

A ticket of #183, grilled with #182 in `docs/grills/2026-12-13-colour-and-components.md`
(questions 13 to 15).

**Went well**

- Every rule here is one a source scan can hold, so the test is a new file of its own
  (`test/one-of-each.test.ts`) rather than more lines in the theme test, which two other tracks
  edit today.
- The Reading view's tool rows and Progress already turned a `ChevronRight` by 90°, so the Metro
  line's Done fold only had to follow them.

**Went badly**

- Twelve docs screenshots change (the TopBar's icon is in most of them, the headings in the Idea
  sheet and Recover). One of them, Host lost, was also remade by the ticket before this one, so
  they were made again after merging main rather than carried through the merge.

**What review found** (two passes, one after the other, each from a fresh read of the diff; no
sub-agent tool here)

- Standards: nothing hard. Judgement call kept: the Heading style's three classes are written out
  at each heading (Duplicated Code); a heading component would also have to carry the wide
  board's dot and the Idea sheet's words, and the test already holds the three in one place. The
  Design page's own headings stay out of the rule, since that page shows the type scale itself.
- Spec: every criterion met. Main brought Home's Needs you list (ticket 471) with a small muted
  heading while this was open; the test caught it on the merge and it takes the Heading style too.
  The ban on `ChevronDown` covers every use outside `components/ui/`, not only disclosures:
  nothing else used it, and a Select's chevron is vendored.

**UX drift:** none left for these three.

**Way through:** no tap budget moves. Storyboard 15's step 1 names `SlidersHorizontal` and its
icon gap closes.

**Did the docs drift?** Storyboard 15 and the docs screenshots change here. Design language §1.7
already named `SlidersHorizontal` and §1.2 the Heading style; the guide names neither icon. The
branch and worktree go with the merge.

**Change**

- Before remaking docs screenshots on a branch, check whether an open branch ahead of it remade
  the same files, and remake after its merge.
