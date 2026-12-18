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
- **Shared pieces (ticket 837).** Three title tiers, Display, Title and Heading, are font-size
  tokens (`text-display`, `text-title`, `text-heading`) that carry their weight and tracking;
  no component sets a tracking or a size above Body, and a dialog's title is the Title, 16 px.
  A section heading is `text-heading` on its own `h2` or `h3`, every fold row is
  `FoldTrigger`, and a group inside a sheet is `sheet-group`.
- **The row recipe (ticket 837).** A row of a list is `ListRow`: Item at its `row` size, which
  holds the row's geometry and gives its title the regular weight and its meta line the Caption
  size. With `asChild` the whole row is one link or button, with `action` beside it. No list
  builds a row or a whole-row target of its own; a test fails on one.
- **Rows fix problems in place (ticket 840).** A row's problem the app can fix in one request
  opens from the row's state in a Popover with its one fix (`RowProblem`); 2.1's Popover allows
  it. One hover, `accent`, from `pressable`, which answers a press in the same colour; and every
  control whose action is on its way shows the 3.4 busy face, a leading icon's place or a
  picker's chevron included. Tests fail on another hover colour.

## Consequences

- Fewer values to choose from means fewer ways for two screens to drift apart, and each rule
  has a test that holds it.
- A later ticket under #828 that changes a foundation adds its line here.
