# Retro: shared pieces replace pasted patterns, part A (ticket 837)

## What happened

Titles took their size, weight and tracking from whatever each file wrote: the registry's
titles from shadcn's own (18 px dialog titles, `tracking-tight` on the empty state's and a
notice's title), the callers from overrides on top. The section heading's three classes were
pasted seven times, two fold rows pasted FoldTrigger's markup at other sizes, and three groups
in a sheet pasted the band's box.

## Change

Three font-size tokens in `index.css`, `text-display`, `text-title` and `text-heading`, carry
their weight, tracking and line height, so each tier is one class; the tracking tokens go.
EmptyTitle is Display; the Sheet, Drawer, Dialog, AlertDialog and Card titles and the TopBar's
place name are Title; every section heading is `text-heading` on its own `h2` or `h3`. A
notice's title wraps instead of clipping to one line. FoldTrigger takes CollapsibleTrigger's
props, and the Empty Flows fold and a transcript's folded block use it. `@utility sheet-group`
is the Session rows' and On GitHub's box. `test/one-of-each.test.ts` fails on a pasted copy of
each, and `test/design-specimen.test.ts` on a specimen that leaves one out. Part B, the row
recipe on `ui/item`, follows in its own PR, which closes the ticket.

## Notes

- Visible changes, all intended: a dialog's title is 16 px, not 18; every sheet's title takes
  the Title's tracking, not only the Idea sheet's and the Stage editor's; a notice's title loses
  `tracking-tight`, so it sits a little wider; a transcript's fold has the 16 px chevron and
  8 px gap of every fold row; the Chat view's "hasn't written anything yet" title is Display,
  as 1.2 says an empty state's title is, not the 18 px medium no style named. Fifteen phone and
  ten desktop guide pictures moved with them, for those reasons alone.
- Deviation: the grill planned a Red and a Green per piece; the section heading is the Heading
  tier's class, so it landed with the tiers, three pairs in all. The registry's unused
  DropdownMenuShortcut also wrote a tracking; it lost it. The grill's copy says what it got
  wrong: ticket 830 had already set `rounded-lg`, and `code-block` is a components class, not a
  `@utility`.
- Net lines in `web/src`: +8, against the grill's +5. The tokens cost twelve lines, and
  FoldTrigger passing its props and the Design page's sheet-group and FoldTrigger specimens
  cost what the deleted overrides and pasted triggers saved. Part B is where lines go down.
- The Red's registry check first read a title's signature as its whole body and passed three
  titles wrongly; the Green fixed the pattern.
- UX drift: none; every change follows 1.2's tiers and 2.3's fold row. Way through: unchanged.
  Docs drift: 1.2, 1.5, 2.3, 3.12, ADR 70 and the guide pictures are updated in this PR; no
  Storyboard names a changed size.
- The branch and its worktree are removed with the merge.
