# Grill: spacing by role, stepping up with the screen (ticket 857)

19 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner, from ticket
857 and its parent 828, PRINCIPLES.md (9, 11), design language 1.3, 1.5, 2.4 and 3.8, ADR 0070,
and the code on `main` (`ui/card`, `ButtonCard`, `HomePage`'s grid, tiles and Workspace cards,
`NeedsYou`, `SettingsSection`, the Design page's 1.3 and 1.5 specimens). The agent's calls are
marked **(call)**.

## The Owner's asks, summarized

Keep the codebase very tight and don't over-engineer. Mobile web first: the phone's values stay
as they are unless there is a reason. Learn the pattern (space chosen by role, growing with the
screen) rather than copy a dashboard's numbers.

## What is there today

- **Card padding is set per card.** shadcn's `Card` has `py-6` and its Header, Content and
  Footer `px-6`, and every card overrides them: a Workspace card `py-4` with `px-4` on its header
  and its picture (16 px), the tiles `px-3 py-3` (12 px), Needs you's card `py-1` with `px-3` on
  its rows, the Design page's two cards `py-4` and `px-4`. Nothing changes with the width.
- **Gaps are set per grid.** The tiles and the Workspace cards are `gap-2` (8 px); Home's stack
  (Needs you, the tiles, the cards, New Workspace) is `gap-4` (16 px); a Settings section's
  heading stands `gap-3` (12 px) over its content, and sections are 20 px apart.
- **1.3** names 4 px steps by role (inside a control 4, between related items 8, the page's edge
  12, a sheet's edge 16, between sections 20) and none of them grows with the screen.
- Settings is not boxed in Cards (principle 25, 2.4): its sections are set apart by heading and
  space.

## Questions and answers

1. **What are the two tokens?** Two Tailwind spacing tokens, `--spacing-card` and
   `--spacing-grid`, in `index.css`, so they read as ordinary utilities (`p-card`, `px-card`,
   `gap-grid`, `w-card`). Each is set on `:root` and stepped up at the two layout widths 1.3
   already uses, 768 px (tablet) and 1024 px (desktop). Width, not pointer: this is layout, and
   1.3's touch rule (input decides touch sizes) is untouched.
2. **Their values?** **(call)** Card padding 16, 18 and 20 px (Tailwind's 4, 4.5 and 5); the grid
   gap 8, 12 and 16 px (2, 3 and 4). The ticket wrote the gap as "12 then 16"; those are its two
   steps up. On a phone the gap stays 8 px, which is today's gap between cards and 1.3's "between
   related items", so Home's first screen loses nothing. The card's phone value, 16 px, is
   today's Workspace card.
3. **Where does the padding live?** **(call)** On `Card` itself, `p-card`, and Header, Content and
   Footer lose their `px-6`. shadcn splits the two so a header's bottom border can run edge to
   edge; no card in the app draws one, and with the padding on the Card the tiles (whose pieces
   sit straight in the Card) need no padding of their own. A card's own `gap` between its pieces
   stays the card's: it is not padding.
4. **Do the tiles change on a phone?** **(call)** Yes, 12 to 16 px. The ticket's problem is that
   cards differ, and a tile is a card; 839 chose 12 px without a reason of its own. A tile is
   then 8 px taller and its words 8 px narrower at 375 px; its words keep their two-line room
   (`min-h-[2lh]`), so a longer line still grows nothing. If a tile's words then wrap past two
   lines on a 375 px phone, the grill is reopened, not the value patched.
5. **Needs you's card, a list of rows?** **(call)** It takes the card's padding on its sides, so
   its rows' words line up with a Workspace card's words below it (16 px, from 12). Its top and
   bottom stay the rows' own room plus 4 px: a row is 44 px on touch with its words centred, so
   16 px more above the first row would put its words 28 px from the edge against 16 px at the
   side, and push Home's first screen down by 24 px. `Card` takes `size="rows"`, shadcn's own
   size prop pattern, which sets `py-1` for a card that is a list of rows. No className sets a
   card's padding.
6. **Home's grid?** The tiles and the Workspace cards take `gap-grid`, so their columns line up at
   every width. **(call)** Home's stack between its groups takes `gap-card`: 16 px on a phone, as
   today, and 18 and 20 px wider. Without it the cards' gap reaches 16 px on a desktop, the same
   as the space between groups, and Needs you, the tiles and the cards would stop reading as
   three groups. The space between groups is then always more than the space inside one.
7. **Settings?** **(call)** Settings has no cards and no grid of cards, by design (principle 25),
   so card padding has nothing to apply to there. Its one role-spaced gap is a section's heading
   over its content, related items, so it takes `gap-grid`: 8 px on a phone (from 12), 12 and
   16 px wider. 1.3 says related items stand 8 px apart, and 12 px had no role; the tighter
   heading also gives an iPhone's first screen 4 px a section (issue 685 cares about that
   screen). Sections stay 20 px apart (1.3), still more than 16 px at a desktop.
8. **The test?** `test/spacing.test.ts`: the two tokens step up as above, at 48rem and 64rem;
   `Card` carries `p-card`; and no opening tag of a `Card`, `ButtonCard`, `CardHeader`,
   `CardContent` or `CardFooter` in `web/src/components` sets any padding class, a string
   constant it passes included. Home's grids and Settings' section use `gap-grid`.
9. **The Design page?** 1.3's specimen gains two measures, inside a card and between cards in a
   grid, drawn from the tokens so they show this screen's step; its two cards (1.5's lift and
   press, 2.4's Card) drop their own padding.

## Plan

- **Files:** `web/src/index.css` (the two tokens), `ui/card.tsx` (`p-card`, `size="rows"`),
  `HomePage.tsx` (tiles, cards, the stack), `NeedsYou.tsx`, `SettingsSection.tsx`,
  `DesignFoundations.tsx`, `DesignComponents.tsx`.
- **Red tests first:** `test/spacing.test.ts` as in 8; `test/design-specimen.test.ts` checks 1.3's
  specimen names both tokens.
- **GLOSSARY:** no new term. **ADR:** one line in ADR 0070.
- **Docs:** design language 1.3 (the two tokens and their steps, Home's groups, Settings'
  heading), 2.4's Card line (padding from the token); the guide's words describe no spacing, so
  only its pictures of Home and Settings change.
- **Net lines:** about +25 / -15 in `web/src` (the tokens and the size prop against the per-card
  values).

Flagged: nothing monumental. Two phone changes, both from the grill's own reasons: the tiles'
padding (12 to 16 px, 4) and a Settings heading's gap (12 to 8 px, 7); Needs you's rows move in
by 4 px (5).
