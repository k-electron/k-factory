# Retro: issue 553, a tap on the board just after Close sometimes opened nothing (this PR)

**Went well**

- k-bench's phone history pointed at a closing overlay that still takes touches. Base UI turns
  the Drawer's viewport and backdrop off for touches as the sheet closes, but the sheet itself
  kept `pointer-events-auto` for the whole slide down. A chip under it lost the tap, and focus
  went back to the chip that had opened the sheet, which is the "takes focus, opens nothing" all
  three sightings showed.
- Measuring where the sheet stands once it is up made the test exact: a tall sheet covers the
  chip, so the tap during the slide lands on the sheet in every engine. It failed 3 of 3 in
  Chromium before the fix and passed 15 of 15 after.

**Went badly**

- The first two diagnostic runs logged history and popstate, which were never the cause. The
  tests that waited for the board to rest after Close hid the bug instead of showing it.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the test waits for the sheet's own transitions rather than a fixed time, and the
  fix is one class on the shadcn Drawer, in the variant style the backdrop already uses.
- Spec: the issue asked for the app's cause, found and fixed. The rest-waits in done-phone and
  done-colour stay, since those tests are about Done, not about a tap during the close.

**Findings that affect real use:** this one. On a phone, a tap in the first ~400 ms after Close
was lost wherever the sheet still covered the board. It now lands.

**Did the UX drift?** No. The sheet slides away as before.

**Did the docs drift?** The design language's gestures passage now says a closing sheet lets
touches through. The branch and worktree go with the merge.

**Change**

- None.
