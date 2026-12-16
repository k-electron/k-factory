# Retro: issue 762, the Idea sheet flair spec watched the sheet rest too late (this PR)

**Went well**

- The iPhone run's failure said exactly what happened: the first section's opacity read 1 at the
  check that expects it still rising. The check started looking only after `openSheet` came back,
  and on a slow runner the sheet had rested and the sections had risen by then.
- The red was reproduced on Chromium by waiting 1.5 s after the tap: the old check read 1, the
  new one still reads the section mid-rise.
- The fix watches from before the tap, as the other motion checks in this spec already do: a
  MutationObserver sees the sheet take `data-rested` and reads the Title field's hit and its
  section's opacity in that same moment, before the next frame. No check was loosened.

**Went badly**

- The issue also named line 265 (the top edge only slides up) on #758 as the same race. It
  wasn't: #758's iPhone failure was `design-sections-phone`, since replaced by #759, and the
  top-edge check already starts its sampler before the tap. Only line 214 needed the fix.

- Its first iPhone run failed another check in the same spec, the header's wash colour, with
  "Clipped area is either empty or outside the resulting image": the comparison swatch sat at the
  sheet's foot, which can lie below the iPhone's screen, and the shot was clipped from boxes read
  earlier. The swatch now sits at the sheet's top right, and both pixels come from the elements'
  own screenshots, as issue 503 did for the contrast checks.

**What review found:** the whole flair spec passed three times over on the phone project, and twice more after the swatch moved; lint
and typecheck pass.

**Findings that affect real use:** none; the app is unchanged.

**Did the UX drift?** No.

**Did the docs drift?** No doc described the check. The branch and worktree go with the merge.

**Change**

- A motion check reads its moment from a watcher set up before the tap that starts the motion.
