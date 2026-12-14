# Retro: ticket 184, UI words follow the glossary and voice (this PR)

**Went well**

- A unit test reads the web app's prose (JSX text and strings of two or more words, not class
  names) with the parser Vite already ships, and lists each avoided word with the word to use.
  It found 18 places; the audit's list was a starting point, half of it already moved on.
- Most of the ticket was rewording. The three behaviours it asked for each got an e2e first:
  a closed Session's link to its Idea, Retry on a conversation that didn't load, and an unknown
  Workspace's address that says so.

**Went badly**

- The first scanner used the TypeScript compiler's API; the repo's TypeScript is the native
  version, which has none. Vite's `parseAst` reads TSX and needed nothing installed.
- A blanket rewrite of test strings also rewrote the scanner's own planted string; caught by
  its test and put back.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: see the PR's Review section.
- Spec: "Open the Idea" no longer existed (ticket 263 gave that notice Carry on); its link to
  the Idea is now in the closed notice's sentence. The audit's other items (Pipeline settings,
  a full stop after interpolated text) had already gone.

**UX drift:** the Storyboards keep "Answer in terminal" and its two lines, so the word test
allows those three, by name. The empty Reading view keeps "Write below to start" after the
Storyboard's words, since an empty state says how to fill it (design language 4).

**Way through:** no step changes. A Session closed elsewhere now offers its Idea beside Carry
on; an unknown Workspace address offers Home.

**Did the docs drift?** The Storyboards, the guide (intervene, review, answer) and design
language 3.2 now use the built words.

**Change**

- For a source scan, check what the installed toolchain offers before writing against an API.
