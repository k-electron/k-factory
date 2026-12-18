# Retro: icons at their sizes, and the board scrolls in PageMain (ticket 833)

## What happened

Four icons were drawn at 12 px, under design language 1.7's 16 px, or 14 px in a chip: the
parent and context lines on an Idea's chip, a folded stop's chevron, and the Waits on lock
under a ticket. On a tablet or desktop the board scrolled inside a ScrollArea, while every
other page, and the board on a phone, scrolls in PageMain.

## Change

The four icons are 14 px, the chip size. The board scrolls in PageMain at every width, so it
keeps room under the TopBar's notices on a wide screen too; its Metro lines already scroll
sideways themselves. Two checks in `test/one-of-each.test.ts` fail on a 12 px icon and on a
ScrollArea in the board's page. Design language 1.7 names the check, and its ScrollArea row now
says what ScrollArea is for: a panel's own scroll, such as the Pipeline panel.

## Notes

- The ticket asked for an e2e that the chip and the folds meet the target size. Ticket 175's
  `e2e/target-size-phone.spec.ts` already measures every control on the board, the chips and
  the folds' triggers among them, and passes: the chip is 44 px on a coarse pointer and a
  fold's trigger reaches 8 px past its pill each way. The board's test now also checks that a
  fold is on screen before it measures, so it can't pass with no fold to measure.
- The drag test found the board by ScrollArea's viewport; it now finds it by `main`.
- UX drift: a wide board's sideways scrollbar is the browser's own, not ScrollArea's.
- Way through: unchanged.
- Docs drift: design language 1.7, its ScrollArea row, the Design page's ScrollArea note and
  Storyboard 18. The meters picture changed, whose chip draws its context line's gauge at
  14 px. The board, add-idea, children and metro pictures moved by less than the local
  tolerance but past it on CI, so they were retaken too.
- The registry's Badge still sizes its icons at 12 px (the TUI view's Reconnecting spinner). It
  is a status, not a control, and stays as shadcn ships it.
- The branch and its worktree are removed with the merge.
