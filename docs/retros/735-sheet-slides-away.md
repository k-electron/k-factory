# 735: the phone's sheet slides away even when WebKit lists no slide as its close starts

## Went well

- The CI count (5 frames) matched what the test sees with the slide turned off, so the reading
  "the sheet closed without its slide" was settled before any code changed.
- Base UI's own source showed the path: it checks the popup's animations one frame into the
  close and removes the sheet at once if it lists none. Hiding the browser's CSS transitions from
  `getAnimations` on Chromium reproduced the CI failure (4 frames), so the fix has a real Red.

## Went badly

- There is still no local WebKit, so the fix answers the most likely cause, not a proven one. If
  the iPhone run shows the 5-frame close again, the cause is elsewhere and #735 reopens.

## Review

- Small, tightly defined fix: one self-review, no separate Standards and Spec passes. Checked:
  the slide's timing repeats `drawer.tsx` (400 ms, same easing), noted at the constant; reduced
  motion is left to its fade; a close that starts mid-slide or from a swipe is left alone, since
  a slide is already running there.

## Findings that affect real use

- On iPhone, Close could make the Idea sheet vanish instead of sliding down. It now slides.

## Did the UX drift?

- No: the slide is the same one the sheet already had.

## Did the docs drift?

- No: no user-visible behaviour or setting changed.
