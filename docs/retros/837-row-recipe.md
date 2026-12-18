# Retro: one row recipe (ticket 837, part B)

## What happened

A row of a list was built five ways. `ListRow` and `ListRowTitle` served six files; Needs you,
Recover and the folder picker built bare `Item` rows; four lists hand-rolled a whole-row target
with the same bleed (`-mx-2`, `w-[calc(100%+1rem)]`, 36 px, 44 px on a coarse pointer); and the
meta line was `ItemDescription` with a `text-xs` override in five places and 14 px on Home.

## Change

`Item` gains a `row` size in `ui/item.tsx` holding the row's geometry and a whole-row target's
hover, and `ItemTitle` and `ItemDescription` read it: the title at the regular weight, free to
truncate, the meta line at Caption size, wrapping. `ListRowTitle` goes. `ListRow` is the list
item: a plain row is the Item itself, and with `asChild` (a whole-row link or button) or an
`action` beside it, a list item holds them. Child Ideas, Tickets, On GitHub, History, Recover,
Needs you and the folder picker use it, and the Design page draws one with an action and a
state. Design language 1.2 (a row's meta line is Caption) and 2.4, and ADR 0070, say so; a scan
in `test/one-of-each.test.ts` fails on a hand-rolled target, `ListRowTitle`, a row's own meta
size or a bare `Item` outside ListRow, the Design page and Settings' Stage rows.

## Notes

- Net lines in `web/src` went down by 14, not 30: the Design page's row example grew by 10 to
  show the action and the state, and Biome lays the new imports over more lines. Outside the
  specimen, about −24.
- A plain row is now as tall as a target row, 36 px and 44 px on a coarse pointer, as the grill
  set: Tickets, History and On GitHub's branch row stand taller on a phone. Needs you's rows sit
  4 px tighter, its meta line drops from 14 to 12 px, and the folder picker's and Recover's
  hover is the full `accent`, as the other whole-row targets were (ticket 840 owns hover).
- Recover's last reply is an excerpt, not a meta line, so it stays a 14 px two-line clamp of
  its own rather than taking the row's Caption.
- Biome asks for an `li` for the list item's wrapper; `ItemGroup` is a `div` with the list role,
  so the wrapper is a `div` with the listitem role and a reasoned ignore.
- The Storyboard 8 phone check, waiting for the new child's glides, failed now and then on a
  glide a later render cut short (it did on the merge base too, under load). With the glide name
  on the list item, as before, and the check waiting out a replaced glide, it passed 12 in a row.
- Pictures retaken: 25 (Tickets, History, On GitHub, Recover, Home, the sheet and the pictures
  that show On GitHub or the folder picker behind them).
- UX drift: the heights and sizes above. Way through: unchanged. Docs drift: 1.2, 2.4 and ADR
  0070 in this change; no Storyboard names a row's size, so none changes.
- WebKit isn't available on the build box, so the iPhone project didn't run locally.
