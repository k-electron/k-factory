# 694: the docs seed waits for its transcript

## Went well

- The stand-in already prints `wrote transcript <section>` once the transcript is on disk, so the seed could wait on a state the app shows rather than on time.

## Went badly

- The Recover screenshot failed once in CI under load and looked at first like a side effect of the screenshot settling change in #678. It was a race in the seed itself, there since the scene was added.

## What review found (two passes)

- Standards: one poll on the screen, no sleep or retry. Nothing else to change.
- Spec: the seed now returns only after the transcript is written, so any scene that closes the Session sees it.

## Findings that affect real use

- None. The race was in the test's seed, not in Recover.

## Did the UX drift?

- No. No screen changed.

## Did the docs drift?

- No. The screenshots are byte-for-byte the same.

## Change

- None.
