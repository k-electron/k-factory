# Retro: the Design page's Back test taps before its parts draw (#820)

## What went well

- The same test failing the same way on two unrelated PRs (813, 819) turned a one-off into a
  pattern worth a fix; the first time it was left alone, which was right for a single failure.

## What to change

- The test now waits for the parts to draw before its first tap; the tap before they draw
  keeps its own test (issue 407).
- Main moved to Playwright 1.66 before this box had its Chromium, so the push check couldn't
  start a browser; the Owner allowed a one-time download. A first try waited on a shortened
  section name, which the spec run caught before the push.
