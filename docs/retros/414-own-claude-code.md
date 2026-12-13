# Retro: issue 414, Sessions run the Owner's own Claude Code, with no warning about its version (this PR)

The Owner's decision on the question #418 left open (grill question 11 in
`docs/grills/2026-12-13-claude-code-pin.md`): option 2, with no warning needed. Recorded as ADR 0054.

**Went well**

- #418 had kept the open question out of the code: setup never installed a Claude Code, so the
  decision removed one flag and one log note rather than an install step.
- The version line is one pure function with one test, so "no warning" became a single assertion
  that the line reads the same whether the versions match or not.

**Went badly**

- #418 printed `docs/setup.md` after the version whenever the two differed and added a note to the
  update log: a warning by another name, built before the Owner had said whether a newer Claude
  Code was something to warn about.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: (judgement) the new line sat inside the brackets install and status already print
  after the path, so brackets nested; reworded with a comma, Red then Green. Nothing hard.
- Spec: every part of the decision met: launch runs `claude` from PATH, bootstrap installs none,
  install and status show both versions plainly, the update log is silent about Claude Code.

**UX drift:** none; nothing on screen changes.

**Way through:** no Storyboard changes; this is terminal output only.

**Did the docs drift?** ADR 0053's considered options, docs/setup.md and the grill record change
in this PR, and ADR 0054 is new. GLOSSARY's **Pinned Claude Code** already said the Host runs the
Owner's own. The branch and worktree go with the merge.

**Change**

- When an open question is escalated, ship only the neutral reading of it (show the facts), not a
  warning that presumes the answer.
