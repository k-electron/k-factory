# 731: a Close keyboard key among the typing keys on a phone

## Went well

- k-bench's phone history (#55, #282) named the key and its place, so the grill had nothing open.
- `useKeyboardUp` already treats losing focus as the keyboard going down, so the key only had to
  blur the terminal.

## Went badly

- The design language allowed an icon alone for a short list that left out the key rows' arrows,
  Enter and Paste, which were already icon-only; this change wrote that practice down.

## What review found (two passes)

- See the PR's review notes.

## Findings that affect real use

- None.

## Did the UX drift?

- No: the key sits at the end of the row, as k-bench had it, and the language now says the key
  rows' symbol keys may stand alone.

## Did the docs drift?

- No: the guide, Storyboard 3 and the icon table say what was built.

## Change

- None.
