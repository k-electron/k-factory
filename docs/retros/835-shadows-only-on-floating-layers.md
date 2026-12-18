# Retro: shadows only on floating layers (ticket 835)

## What happened

Design language 1.5 had five elevation levels. Two of them, resting and raised, put a shadow on
the page's own surfaces: Home's Workspace cards, the board's chips, the Design page's index and
the registry's Card. A card lifted from resting to raised under a mouse by fading in a pre-drawn
shadow layer (`elevation-lift`). Go to latest's halo was an arbitrary shadow, the one the shadow
scan let through by name. The Owner chose shadows only on layers that float above the page.

## Change

The resting and raised tokens, their Tailwind names and `elevation-lift` are gone. Cards, chips
and rows sit flat on their border or shade; a card or chip still lifts 1 px with its Decor glow
under a mouse and presses in under a finger. Floating, overlay and dragged stay. Go to latest's
halo is the decor glow in the primary colour, so the scan allows no shadow by name. Checks in
`test/theme.test.ts` fail on a resting or raised token or class anywhere, `components/ui/`
included; the e2e specs that measured the resting shadow now measure none. The Design page's
elevation list shows the three levels left. Design language 1.5 states the rule, and the
Storyboards' Elevation and shade rows say the page's surfaces sit flat.

## Notes

- `e2e/elevation.spec.ts` tested only the lift from resting to raised, so it went with it.
  `e2e/elevation-lift.spec.ts` became `e2e/lift-flat.spec.ts`: a card and a chip lift 1 px with
  no shadow and shift nothing, and under reduced motion the lift is a colour change.
- ADR 0048 carries an amendment line for this ticket, as amended ADRs do.
- The decor glow is softer than the old halo: a wash's strength, blurred. ADR 0045 asks for a
  soft glow, and the dot still marks new turns.
- UX drift: cards and chips lose their faint resting shadow; in dark, a hovered card no longer
  takes the raised face.
- Way through: unchanged.
- Docs drift: design language 1.5 and 14 Storyboards. No guide picture moved: their tolerance takes a soft shadow.
- The branch and its worktree are removed with the merge.
- A later check of the reference's real styles confirmed the rule: a shadow means a layer
  floats and grows with how far it floats, in three sizes (menus, sheets, toasts and
  tooltips); cards get none. The floating, overlay and dragged tokens already follow it.
