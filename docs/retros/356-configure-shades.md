# Retro: ticket 356, Configure's places take their levels and shades (this PR)

**Went well**

- Measuring what #283, #264 and #351 had already built cut the work to six class lists and a
  `data-slot`. The spec checks the whole list from Storyboards 14 to 18, the built parts too, so
  it holds them all.
- The level readers from #351's spec now live in `e2e/elevation.ts`, so both specs read levels
  the same way.

**Went badly**

- The Red looked for Override a Stage as a button. It is a combobox, the Base UI trigger's role,
  so the test was fixed in the Green. That was the test's fault.
- Storyboard 18 names #356 too, and I found it only when I closed the gaps. A second Red and
  Green cover the Design page's index and bar.
- Adding `--shade-inset` to every text surface in the contrast test failed two status colours
  in light. No status words sit on a well, so the test checks what does sit there.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the wells and bands are classes on existing components. The code field's well is
  in `SavedTextField`, where its kind is decided, not at each caller.
- Spec: each acceptance line has a test. The e2e covers light and dark, the contrast test covers
  `shade-inset` and `shade-band`, no box-shadow animates, and the Configure walks pass.

**Findings that affect real use:** none to file.

**Did the UX drift?** No. Selection stays `accent`, never raised, and nothing inside what
floats stands higher than it.
