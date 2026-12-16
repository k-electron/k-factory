# 731: a Close keyboard key among the typing keys on a phone

## Went well

- k-bench's phone history (#55, #282) named the key and its place, so the grill had nothing open.
- `useKeyboardUp` already treats losing focus as the keyboard going down, so the key only had to
  blur the terminal.

## Went badly

- The design language allowed an icon alone for a short list that left out the key rows' arrows,
  Enter and Paste, which were already icon-only; this change wrote that practice down.

## What review found (two passes)

- Standards: widening 1.7's icon rule needed an ADR (now ADR 0066); Storyboard 3's As designed
  column lacked the key; two comments in `TerminalKeys.tsx` no longer matched; the spec repeated
  a focus probe. All fixed.
- Spec: the test would pass a key that sent the Session a byte, or whose press took focus. It now
  types a line, closes the keyboard and sends it with the extra row's Enter, and checks the press
  cancels its pointer down; each check fails when the code is broken that way.
- Spec: #731 named Storyboard 2, which has no terminal step; the grill records why Storyboard 3
  changed instead.
- The push's unit run caught what review only called a judgement call: a repo test keeps
  `ChevronDown` out of the app's own components, since a chevron there is a disclosure. The key
  is `KeyboardOff` instead.
- The roadmap also drops #559, closed on 15 Dec, as the builders' rules ask.

## Findings that affect real use

- None.

## Did the UX drift?

- No: the key sits at the end of the row, as k-bench had it, and ADR 0066 says the key rows'
  symbol keys may stand alone. At 390 px the ten typing keys are about 35 px wide each, 44 px
  tall; narrower than the 44 px target, as the row already was, and noted, not changed.

## Did the docs drift?

- No: the guide, Storyboard 3 and the icon table say what was built.

## Change

- None.
