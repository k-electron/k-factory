# Retro: ticket 283, shadows and shades as tokens in light and dark (this PR)

**Went well**

- Every level and shade is Primer's own value, checked against literals in
  `test/contrast.test.ts`, so a token can't drift from Primer without a test failing.
- The theme scan reads what floats where it is drawn (`data-slot`), so a registry update that
  brings back `shadow-lg` on a dialog fails at once.
- The lift fades a shadow drawn beforehand and moves by transform, the same shape as Lift's
  glow, so the motion helpers already knew how to check it.

**Went badly**

- The work was interrupted after nine commits and picked up by a second agent. Two things the
  first had not run were waiting: the lint (`div role="group"` wants a reason) and an e2e that
  still expected an Idea's Sheet on the page colour in dark. Both were one-line fixes, but only
  a run of the touched specs' neighbours found the second.
- One acceptance criterion couldn't be met inside the rules: a control's edge at 3:1 on the
  shades. Primer's emphasis border reaches 2.81:1 on dark's raised face, the next Primer step
  is as bright as muted text, and shadcn's `--input` is a control's dark fill as well as its
  edge. It is split into #373 for the Owner's call, with the measurements.

**What review found** (both axes run one after the other by one agent, no sub-agents)

- Standards: the tailwind-merge list restated the level names (now taken from the design
  language's list); a shade had no type of its own (now `ShadeToken`); Flow lines and markers
  weren't checked on the shades, which design language 1.1 asks of every surface (now checked;
  they pass).
- Spec: the control-edge criterion, as above.

**UX drift:** none found. Sheets, dialogs and menus in dark now stand a step lighter than the
page, which is design language 1.5's rule, not a drift.

**Did the docs drift?** Design language 1.5 now names light's well step, the shade utilities and
`elevation-lift`; six docs screenshots were made again with `pnpm docs:screenshots`. The branch
and worktree go with the merge.

**Change**

- A spec that sets a contrast ratio for existing tokens measures today's values against it at
  the grill, so a ratio Primer can't reach is the Owner's call before tickets, not a split
  after.
