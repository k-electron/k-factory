# Retro: ticket 307, the section-glide check waited for the wrong thing (this PR)

**Went well**

- A throwaway probe caught the moment the check tapped Sections: in every run the glide to 1.1
  was 66 to 233 ms into its 300 ms, and once the tap landed before its first frame the way back
  rightly made no glide. Holding that glide at its first frame as Sections was tapped turned the
  flake into a failure every time (40 of 40, "Expected: 3, Received: 2", the CI message), and
  waiting for the glide to end made the same loop pass every time (40 of 40).
- The product was right, so nothing in it changed: tapped back before the glide is drawn, the
  content is already where the index is, and moving it would be motion for nothing.

**Went badly**

- Plain load on the build box never reproduced it: 130 runs of the old check, idle, beside busy
  loops, at 12 workers and squeezed onto one core, all passed. Load slows the test as much as the
  page, so the window stayed shut; only holding the glide opened it.

**UX drift:** none; no screen changes.

**Change**

- A motion check that taps again after a glide waits for the content to stop moving first
  (`getAnimations()` finished), rather than for the move to be recorded: recorded means started,
  not drawn.
