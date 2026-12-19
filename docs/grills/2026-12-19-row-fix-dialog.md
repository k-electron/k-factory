# Grill: a row's fix opens a small dialog, and a row's button says by its fill whether it needs fixing (ticket 853)

19 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner, from ticket
853 and its parent 828 (the cleanup pass after 833 to 840), ticket 840's grill
(`2026-12-18-rows-fix.md`) and retro, PRINCIPLES.md (9, 11), design language 1.4, 2.1, 2.3, 2.4
and 3.4, ADRs 0068 and 0070, Storyboard 1, and the code on ticket 840's branch (`ListRow`'s
`RowProblem`, `NeedsYou`, `AppSheet`, `ui/dialog`, `ui/drawer`). A check of a polished
dashboard's real code, not its pictures, found two things 840 got differently. The agent's calls
are marked **(call)**.

## The Owner's asks, summarized

Keep the codebase very tight: reuse the app's existing Dialog-or-Drawer pattern and delete the
row's Popover path rather than keep both. Mobile web comes first. Learn the pattern, don't mimic
the values. Finish the roadmap first, then clean up in one pass, through the usual process.

## What is there today

- **The fix:** Home's Needs you row for a Session that Exited or Stopped by itself draws its
  state as `RowProblem`, a Dense ghost Button lifted over the row's target, which opens a Popover
  anchored to the row: why in one line and Carry on (outline). The row's own action, Open Session,
  stays at its end, and the top row's action is Home's one default Button.
- **Dialog or Drawer:** no Dialog in the app becomes a Drawer on a phone today. The one
  responsive place is `AppSheet`: on a phone a Base UI Drawer from the bottom, with the WebKit
  fixes of issues 683, 715 and 735 (its rest, its slide away), and on a wide screen a Sheet from
  the right. Sheet and Dialog are both Radix's Dialog, so the Sheet's root, title and description
  already serve a Dialog; only the content differs (`SheetContent` or `DialogContent`).
- **Row buttons:** Needs you's rows each end in one Button, the top one default, the rest
  outline: Answer for Waiting, Open Session for a Bell or an ended Session. Every other row's
  trailing control only goes elsewhere or edits (On GitHub's Change, ghost; a Ticket's number, a
  link; Recover's icon; History's icon controls) and none has a problem to fix.

## Questions and answers

1. **Where does the fix open?** In a small centred Dialog when wide and a Drawer from the bottom
   on a phone, the reference's pattern, not a Popover pinned to the row. A Popover is for the
   detail behind a glanceable value; a fix is something the Owner acts on, which 2.1 kept out of
   a Popover before 840. 2.1's Popover row goes back to what it said before 840.
2. **Which Dialog or Drawer?** **(call)** `AppSheet`, with one prop on its content, `small`: on a
   wide screen `DialogContent` in the Sheet's place (same Radix root, title and description), on a
   phone the same Drawer as every sheet, as tall as what it holds instead of the Sheet's fixed
   92 % (its fixed height is there so a changing sheet's top edge stays put; a small fix doesn't
   change). One responsive piece, its WebKit fixes kept; no second Drawer.
3. **What opens it?** **(call)** The row's own button. The polished dashboard's rule is that a
   row's button is filled when its row has a problem to fix and outline when it only goes
   elsewhere, so the button that is filled must be the fix. The ended row's trailing Button
   becomes `Carry on…` (the ellipsis: it opens a place first, as `Add Idea…` does), its target the
   whole row, as every Needs you row's is. The Dense ghost trigger goes, and `Exited` or `Stopped`
   is words beside the title again, as before 840. One control per row (2.4) holds.
4. **What does it hold?** **(call)** The Idea's title as its title (3.4: a confirmation names the
   item), why it ended as its description (the same words the Popover showed), then **Carry on**
   (default, `RotateCcw`, a `HostButton` with its Callout) and **Open Session** (outline), since
   the row no longer opens the Session: the Owner who wants to look first still can. Stacked on a
   phone with Carry on on top, side by side when wide with Carry on at the right. Carry on opens
   the new Session with its Prompt typed (ADR 0068) and asks nothing first, as nowhere does.
5. **Is the dialog a history step?** **(call)** No, as the Popover wasn't: a swipe down, Close,
   Escape or a tap outside closes it. Carry on leaves Home for the new Session, and a step
   under it would reopen the dialog on Back. Only the Capture and New Workspace Dialogs, which
   start something, are steps.
6. **Fill and the view's one primary?** **(call)** Fill says a row has a problem; 3.4 still holds
   one default per view. So in Needs you, the first row with a problem takes `default`, Home's
   one primary; a later problem row takes `secondary`, filled but not the primary's colour (2.3
   already lists secondary among the others); a row that only goes elsewhere (Answer, Open
   Session) is outline. With no problem row, Home has no default Button, as Home with nothing
   needing the Owner already has none (#260): the loud thing on Home is opening a Workspace.
   Answer steps back to outline: a Waiting Session isn't broken, it waits on the Owner's turn.
7. **Which other rows change?** None. On GitHub's Change is a ghost edit beside a link row, a
   Ticket's number is a link, Recover's and History's controls are dense icons: none has a problem
   to fix, and none is filled. 2.4's trailing-slot rule takes the fill rule so the next row starts
   from it.
8. **Monumental?** No. A reversal of one 840 call (the Popover) the Owner's reference asked for.

## Plan

- **Files:** `AppSheet.tsx` (`small`), `ListRow.tsx` (`RowProblem` and its Popover go; `RowFix`,
  the filled trigger and its small place), `NeedsYou.tsx` (the ended row ends in `RowFix`; the
  first problem row is the default; `RowMark`'s words path back), `DesignComponents.tsx` (the
  specimen's ended row).
- **Red tests first:**
  - `e2e/home-needs-you-phone.spec.ts`: a Waiting row's Answer is outline and Home has no default
    Button; the Exited row's one button is `Carry on…`, default, and opens a Drawer on a phone
    holding why, Carry on and Open Session; wide, the same row opens a centred Dialog.
  - `test/design-specimen.test.ts`: the specimen draws an ended row with `RowFix`, its fix
    inside; `ListRow.tsx` has no Popover and opens `AppSheetContent small`; 2.1's Popover row says
    "anything the Owner must act on" again; 2.4 says a row's button is filled when it has a problem
    to fix.
- **Docs:** design language 1.4 (840's Dense paragraph goes, which also mends its table), 2.1
  (Popover row back; Dialog row: a row's fix, a Drawer on a phone), 2.3 (default or secondary for
  a row's fix), 2.4 (trailing slot fill rule; `RowFix`); ADR 0070 one line; the specimen;
  Storyboard 1 (first screen, primary, the move); the guide's Home lines; the Home pictures,
  whose Answer is outline now.
- **Net lines:** about +35 / −30 in `web/src`: `small` (about 8), `RowFix` against `RowProblem`
  (about the same), the ended row's dialog body (about +8), the primary pick (2).
- _(as built)_ As planned. Net lines in `web/src`: +60, the dialog body and its imports against
  the Popover's few lines (retro: `docs/retros/853-row-fix-dialog.md`). New Workspace's desktop
  picture was retaken too, as Home's Answer shows behind its Dialog.

Flagged: nothing monumental. One reversal: 840's Popover for a row's fix (1).
