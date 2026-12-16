# Retro: issues 590, 512 and 733, a pick in a list tapped while the sheet or list still moved (this PR)

**Went well**

- Both flakes had the same shape: a test picked an option the moment it showed, while the sheet
  under it was still rising or the list was still opening. Picking Grill in Move to (590) and
  picking an override and its Model (512), and picking beta in the capture before Enter (733) now wait for the sheet to rest and the list to finish
  opening, then a frame to draw, and a picked list to have closed, as a finger would. Two helpers,
  `untilListOpens` and `untilListCloses` beside `untilSheetRests`, and `pickInMoveTo` for the many specs that start a Grill Session. No check
  was loosened.

**Went badly**

- No red for either: a busy runner's timing can't be forced locally, so the fix is the Owner's
  phone-and-touch best-guess hardening rule. Three issues ship in one PR because they share the fix. 733's Host-first check stays, so a
  third sighting would still say which reading held.
- My first try for 512 waited for the sheet while the picked list was still closing, which counts
  as a second dialog; the full phone suite caught it, and the test now waits for the list to go.

**What review found:** the whole phone suite and the desktop Session view spec pass; lint,
typecheck and the roadmap test pass.

**Findings that affect real use:** none; the app is unchanged.

**Did the UX drift?** No.

**Did the docs drift?** No; all three issues leave the order.

**Change**

- None new: the same rule as issues 762 and 773, a motion or a layer is tapped or read once it
  has arrived.
