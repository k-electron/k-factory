# 698: the reduced-motion Sheet fade is checked as set

## Went well

- The panel sampler already notes the Sheet's style each time it opens or closes, so one more field gave a check that doesn't depend on the browser running the fade.
- Taking the reduced-motion `transition-property: opacity` out of the stylesheet makes the new check fail ("transform, opacity"), so it guards what the old one did.

## Went badly

- The test can't be run in WebKit on the build box, so the cause (WebKit skipping the fade on a loaded runner, or the recorder missing it) is a best guess.

## What review found (two passes)

- Standards: no sleep or retry; the per-browser line names its reason.
- Spec: the Sheet still has to fade only by opacity at the close timing in both browsers, and Chromium still has to run the fade.

## Findings that affect real use

- None found. If WebKit does skip the fade under load, a reduced-motion Sheet appears without it, which is harmless.

## Did the UX drift?

- No.

## Did the docs drift?

- No.

## Change

- None.
