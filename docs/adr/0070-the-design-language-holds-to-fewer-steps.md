# 70. The design language holds to fewer steps

A design study in December 2026 compared k-factory with a well-made dashboard and found places
where the design language allowed more variety than it needed, or where the app and the docs
disagreed. Each finding is a ticket under #828. This record collects the decisions those
tickets make to the design language's foundations and components, so the rule in the design
language ("a change to any of them is an ADR and an edit here") has one place to point.

## Decisions

- **Motion (ticket 829).** The four motion tokens (`open`, `close`, `hover`, `reveal`) are the
  whole set. No component sets its own duration or curve; a test fails on one.
- **Corners (ticket 830).** Corners come from three steps, `sm`, `md` and `lg`, and `full` for
  a pill. No `rounded-xl`, no pixel radius; a test fails on one.
- **Bars (ticket 831).** The Meter is the one bar. Given its lines it is a gauge with levels;
  without them it is a progress bar. The registry's separate Progress component goes.
- **The Title (ticket 832).** The Title, the TopBar's place name, is 16 px semibold, the size
  the app already drew. The docs said 18 px; the Owner chose 16 px. The Title and the Heading
  are now the same size and differ by weight alone.
- **Icons and page scroll (ticket 833).** An icon is 16 px, or 14 px in a chip; none is
  12 px. Every page, the board included, scrolls in PageMain at every width; a test fails on
  either.
- **Code size (ticket 834).** Everything in the code font takes the Code style, 13 px, inline
  code included. A field the Owner types code into keeps 16 px on touch and takes 13 px under a
  fine pointer; a test fails on any other size.
- **Shadows (ticket 835).** Only a layer that floats above the page casts a shadow: floating,
  overlay and dragged. Cards, chips and rows sit flat, edged by their border or shade; the
  resting and raised tokens go. The Owner chose this.
- **States and figures (ticket 836).** A state is a Badge from one set, the same on every page,
  drawn in its role's quiet pair (a pale tint of the hue with deeper words, derived from the
  status token), and a Session row shows one. Every figure is tabular; a reading's value is data,
  in the code font, its denominator and unit muted, and a count beside a heading is muted whole.
- **Shared pieces (ticket 837).** Three title tiers, Display, Title and Heading, are font-size
  tokens (`text-display`, `text-title`, `text-heading`) that carry their weight and tracking;
  no component sets a tracking or a size above Body, and a dialog's title is the Title, 16 px.
  A section heading is `text-heading` on its own `h2` or `h3`, every fold row is
  `FoldTrigger`, and a group inside a sheet is `sheet-group`.
- **The row recipe (ticket 837).** A row of a list is `ListRow`: Item at its `row` size, which
  holds the row's geometry and gives its title the regular weight and its meta line the Caption
  size. With `asChild` the whole row is one link or button, with `action` beside it. No list
  builds a row or a whole-row target of its own; a test fails on one.
- **Meter ticks (ticket 838).** A meter inline in a row at text size draws as seven 3 px ticks
  in the bar's 40 px, lit in its level's colour, the unlit ones 3 px dots in the track's, with the
  same value and words; a meter with room of its own keeps the bar. No meter animates its fill.
- **Rows fix problems in place (ticket 840).** A row's problem the app can fix in one request
  opens from the row's state in a Popover with its one fix (`RowProblem`); 2.1's Popover allows
  it. One hover, `accent`, from `pressable`, which answers a press in the same colour; and every
  control whose action is on its way shows the 3.4 busy face, a leading icon's place or a
  picker's chevron included. Tests fail on another hover colour.
- **The large step (ticket 848).** A fourth radius step, `xl`, is `--radius` + 4 px, 14 px, in
  place of Tailwind's own 12 px. A surface is one step larger than what it holds: cards,
  dialogs, popovers and the phone's sheet at `xl`, the notices, groups and menus inside or over
  them at `lg`. This supersedes ticket 830's "no `rounded-xl`"; a test holds each surface and
  menu to its step.
- **A row's fix opens a small dialog (ticket 853).** A row's problem with one fix opens from the
  row's own Button, filled, in a small centred Dialog, a Drawer on a phone (`RowFix`, with
  `AppSheetContent small`), not a Popover, which goes back to a glanceable value's detail. A row's
  Button is filled when its row has a problem to fix and outline when it only goes elsewhere; the
  first row to fix is the view's one default, a later one secondary.
- **Snap and press (ticket 849).** A fifth token, `snap`, 150 ms in and 100 ms out on Primer's
  curves, times the small overlays anchored to a control: menus, a Select's or Combobox's list,
  a Popover. Sheets, drawers and dialogs keep `open` and `close`. A press under a finger is a
  1 px shift down at `hover`, never a scale, and a menu's trigger doesn't press.
- **The Skeleton's pulse (ticket 854).** The Skeleton pulses on the app's own `motion-pulse` in a
  2 s loop, never Tailwind's `animate-pulse`; a test fails on that. It keeps pulsing under
  reduced motion, as a Spinner does.
- **A short sheet travel (ticket 855).** On a wide screen the Sheet fades in from 40 px off its
  edge at `open` and leaves the same way at `close`, rather than sliding its whole width; the
  phone's Drawer is unchanged, and under reduced motion it only fades.
- **The nudge (ticket 856).** A link to somewhere else nudges its trailing arrow 2 px the way it
  points under a mouse, at `hover` (`link-nudge`); nothing moves under a finger or with reduced
  motion.
- **A long scroll area's foot (ticket 858).** Sheets, the folder picker's rows and Recover's
  Changed files fade their foot by the smaller of 12% and 40 px (`scroll-fade`), clearing over
  the last 40 px of scroll where the browser drives an animation by scroll, a static fade
  elsewhere and under reduced motion. The Chat view, pages, pickers and the terminal keep a
  plain edge.
- **A long scroll area's foot (ticket 858).** Sheets, the folder picker's rows and Recover's
  Changed files fade their foot by the smaller of 12% and 40 px (`scroll-fade`), clearing over
  the last 40 px of scroll where the browser drives an animation by scroll, a static fade
  elsewhere and under reduced motion. The Chat view, pages, pickers and the terminal keep a
  plain edge.
- **Group labels (ticket 850).** A group inside a sheet or card, a set of rows or its box, is
  named by `GroupLabel`: a fourth tier token, `text-label` (12 px, medium, +0.05 em), in muted
  capitals drawn by the style, its count muted on the right. The Heading tier is for a page's
  sections; a form keeps its legends. `sheet-group` already sits one step inside its sheet's
  corner. A test fails on capitals or the Label anywhere else.
- **Spacing by role (ticket 857).** A card's padding and a grid's gap are two tokens,
  `p-card` (16, 18, 20 px) and `gap-grid` (8, 12, 16 px), that step up at 768 px and 1024 px.
  `Card` carries the padding and no card sets its own, a list of rows only trimming its top and
  bottom; Home's grids and a Settings section's heading take the gap. A test fails on a card's
  own padding.
- **Quiet tiles (ticket 851).** A stat tile is a quiet block: the muted fill, no border, no
  shadow, one radius step inside the cards beside it. Its number carries a status word from its
  bands (the plan's from its Meter's lines), and in a change or meaning line only the number or
  time is in ink.
- **A next step lands on its row (ticket 852).** A line that points to the next thing to do
  scrolls its row clear of the TopBar, by its scroller and scroll margin, with no address, and
  plays one highlight, `land`, an opacity fade at `reveal`, the same in place under reduced
  motion. No scroll library.

## Consequences

- Fewer values to choose from means fewer ways for two screens to drift apart, and each rule
  has a test that holds it.
- A later ticket under #828 that changes a foundation adds its line here.
