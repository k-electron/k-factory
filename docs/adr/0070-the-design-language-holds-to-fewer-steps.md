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
- **The large step (ticket 848).** A fourth radius step, `xl`, is `--radius` + 4 px, 14 px, in
  place of Tailwind's own 12 px. A surface is one step larger than what it holds: cards,
  dialogs, popovers and the phone's sheet at `xl`, the notices, groups and menus inside or over
  them at `lg`. This supersedes ticket 830's "no `rounded-xl`"; a test holds each surface and
  menu to its step.

## Consequences

- Fewer values to choose from means fewer ways for two screens to drift apart, and each rule
  has a test that holds it.
- A later ticket under #828 that changes a foundation adds its line here.
