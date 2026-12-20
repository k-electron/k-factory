# Retro: a fork shows its options with their drivers, and a Move says why it carries on (issue 896)

## What happened

Ticket B of spec #894 (grill `2026-12-20-suggested-choices`, ADR 0072), on top of #895's work:
where Matt Pocock's process forks, the Idea sheet now shows each option with the driver that
decides it and picks none, and every Move's Button says why it carries on the conversation or
starts fresh. Built test first: a Red commit with a failing test for each acceptance criterion,
then Green.

## Change

- **`routesOnSheet`** in `place.ts`, pure: two Buttons where a Stage suggests a Route or has
  one, up to five fork options; the rest lead Move to. `ROUTE_BUTTONS` moved there beside
  `FORK_OPTIONS`.
- **The fork** (`RouteFork` in `IdeaMoves.tsx`): a RadioGroup, legend "Pick the next step", of
  compact shadcn choice cards (the Route's words, its driver under them in `text-xs`), none
  picked; one HostButton, the sheet's default, disabled reading "Pick a way" until a pick, then
  the picked Route's words, fading in anew, described by the driver. Busy and failure show on it.
  The pick is the sheet's state, held for the Stage it was made at.
- **`RouteMove`**: one Route's Button and its quiet lines, shared by the Buttons and the fork:
  the reason, the new line on why the Move carries on or starts fresh, then the running
  Session's context fill with Compact first. The lines block is marked for the sheet's glides.
- **`moveLine`** in `sessionPolicy.ts` and **`moveLineAt`** in `move.ts`: "Carries on: needs
  this conversation word for word" (Grill, Spec, Tickets), Retro's "it reviews the build in this
  conversation", "Starts fresh: each build gets a clean window" (Build, Implement, Diagnose,
  Triage), "a clean window for one question" (Chart, Wayfind, Prototype, Research, Decide),
  "Past your context line: compact before going on", and plain words for a Stage of the Owner's
  own or a Continue Stage with nothing to carry on.
- **The Tickets list**: "Or build one yourself, a fresh Session each" above the rows wherever a
  row offers Build.
- Docs: the guide's Steer page ("Pick at a fork"), Storyboards 4 (budget 8: the pick is a tap),
  6 (its gap closed) and 8 (the Tickets line), design language §2 (the worked example "a
  fork"), ADR 0072 (the carry-on line).

## Notes

- The issue's carry-on words, "Carries on: the next step needs this conversation word for
  word", wrapped to two lines at 390 px, as did "Compact first: past your context line: compact
  before going on" beside its own Checkbox's words. Shortened to "Carries on: needs this
  conversation word for word" and "Past your context line: compact before going on", each one
  line, and the unit test holds every line to 53 characters.
- A Continue Stage with nothing to carry on (an Idea moved there without a Session) opens a new
  conversation, so it says "Starts fresh: nothing to carry on yet" rather than claim it carries
  on. The words for a fresh Stage are keyed by the default Stages' names; a renamed or new Stage
  gets "Starts fresh: a clean window".
- The pick first lived in `RouteFork`'s own state, so the sheet's FLIP glides never ran when its
  lines landed and Storyboard 4's walk measured a layout shift of 0.029. Holding the pick in
  `IdeaSheet` lets `useGlide` see the change; the walk measures none.
- Cards at shadcn's default padding put "Pick a way" below an iPhone 14's 664 px first screen
  under the Session row (Storyboards 4 and 12 failed in WebKit). Compact cards (`px-3 py-1.5`,
  `text-xs` drivers, 51 px each, still past the 44 px target) bring its foot to 657 px.
- Twelve existing specs read Grill's, Triage's or Diagnose's Buttons or Move to's Routes group
  at Grill and now pick from the fork; two that needed a Route in Move to add a third Route at
  Spec instead. `routes-settings.spec.ts` sits beside #897's Settings work: only its reading of
  the sheet changed.
- UX drift: none beyond the spec. Shadcn RadioGroup, Field and HostButton; the Button's words
  fade, and the lines glide in; no new colour or Badge.
- Docs drift: the guide's pictures (the Spec sheet now has a carry-on line under each Route)
  and the walkthroughs are retaken by #898, so `docs/screenshots` is untouched here.
