# Retro: #125, the terminal in Primer's palette and Monaspace Neon (PR #134)

**Went well**

- The repaint listens for the one event the Appearance already fires, so the terminal swaps colours in place, and the e2e proves the socket and the screen survive it.
- Checking the font's glyphs before shipping found that the Fontsource package is a Latin subset without box drawing or Claude Code's symbols; vendoring GitHub's full 1.400 web font, pinned by SHA-256, fixed it.

**Went badly**

- The first Green used the subset font and only the Spec review's question about glyph coverage caught it, after the demo was recorded; the demo had to be recorded again.
- A comment saying "#125" failed the no-hex-colour test, which can't tell an issue number from a colour.

**Change**

- For a terminal font, check it covers box drawing and the symbols Claude Code draws before the first Green, and write "ticket NNN" in web source comments.

This retro is in #126's PR, the next one after the merge it is about.
