# Retro: issue 798, the new Workspace's reduced-motion fade check missed the fade in WebKit (this PR)

**Went well**

- The failure was read from GitHub's log, not guessed: `entrances` listed 0 fades, because
  WebKit stops listing a 200 ms fade once it has ended, and a loaded runner showed the picture
  only after that.
- A Red test made it happen every time, in Chromium too: it reads the fades 400 ms after the
  picture shows. It failed both places (Home and a new Workspace) before the fix.
- The fix follows decoration's for issue 522: each entrance on the picture is kept as it starts,
  read through the motion recorder from issue 520, so a later read still has it.

**Went badly**

- The first fix read the picture's style after the fact. Review caught that under reduced motion
  the style sheet names the fade on every element whether or not one ran, so that read proved
  nothing. Keeping each fade as it starts proves it ran.
- WebKit can't run on the build box, so the iPhone run on CI is the check.

**What review found** (one pass, both axes, from a fresh read of the diff)

- Standards: the retro was missing (this file); the helper repeated a pattern already in
  decoration's spec (now followed).
- Spec: the after-the-fact read could pass with no fade at all (fixed, above). Everything the
  test asked before it still asks.

**Findings that affect real use:** none; the app's fade was as designed, the test missed it.

**Did the UX drift?** No.

**Did the docs drift?** No. The branch and worktree go with the merge.

**Change**

- None.
