# Retro: spec #165, meters (PR #212)

**Went well**

- #166 put Claude Code's own status line JSON into pane options, so meters cost no extra process and the Owner's own status line still runs on the same input.
- #168 reused #167's `Meter` as planned, because #168 was held until #167 merged rather than run in parallel.

**Went badly**

- Migration index 19 was taken by #152 and #166 at once; the merger renumbered #166's to 20. Reserving ADR numbers worked; migration indexes weren't reserved.
- A plan reading in the same second as the kept one was dropped, and the tests hid it behind a 1.1 s pause. The Spec review found it; the fix freezes the fake clock instead.
- The spec (D4: `used_percentage`) and ticket 167 (tokens over the whole window) disagree on context fill. The code follows the ticket; the spec text was left as it was.

**UX drift:** the meter's look and words came without an ADR; ADR 0039 now records them.

**Change**

- Reserve migration indexes per track, like ADR numbers. A test that needs a pause to pass is a finding.

This retro is in the first PR after the merge it covers.
