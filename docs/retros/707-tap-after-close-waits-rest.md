# 707: the tap-after-close test waits for the sheet to rest

## Went well

- The sheet already marks `data-rested` only once it has arrived (#703), so the test could wait on that state instead of on the browser's list of animations.
- The late listing that WebKit shows on a busy runner is now played in Chromium too, so the race fails the same way on every engine and every run.

## Went badly

- The test from #553 copied the old wait on `getAnimations()`, which #683 had already shown to be unsafe on WebKit. It failed on iPhone in CI from the start.

## What review found (two passes)

- Standards: one wait on a state the app shows, no sleep or retry. The stub matches the one in the idea sheet test.
- Spec: the first check now measures a sheet that has arrived, and the tap still lands while the sheet slides away.

## Findings that affect real use

- None. The app already behaved; only the test measured too early.

## Did the UX drift?

- No. No screen changed.

## Did the docs drift?

- No.

## Change

- None.
