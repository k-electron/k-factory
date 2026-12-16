# Retro: issue 520, the motion recorder missed short fades in WebKit (this PR)

**Went well**

- k-bench's lesson (its #321 and #324) was never to rely on reading an animation when its event
  arrives. The recorder now reads the animation while it runs, and from the style sheets (its
  keyframes, and the element's animation timing) once it has ended, so a late `animationstart`
  still records it.
- A test models WebKit's order in Chromium: a listener ahead of the recorder ends the fade before
  the recorder hears of it. It recorded nothing before the fix.
- Decoration's and the Pipeline line's own entrance records read through the same function, so
  the "0 of 7" fades and the "delay reads -1" rises have one cause and one fix.

**Went badly**

- Reading from the style sheets also found a fade that lasts no time: Radix's Tabs keeps a tab's
  first draw still with a 0 s animation. It runs no frame, so the recorder leaves it out, as it
  did before by chance.
- WebKit couldn't run on the build box, so the iPhone run on CI is the check.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: none beyond the 0 s case above.
- Spec: the four tests tagged for this issue run in WebKit again, untagged; decoration's
  reduced-motion test, which failed the same way untagged, reads through the fix too.

**Findings that affect real use:** none; the app's motion was as designed, the tests missed it.

**Did the UX drift?** No.

**Did the docs drift?** No: `recordMotion`'s own comment says it. The branch and worktree go with
the merge.

**Change**

- None.
