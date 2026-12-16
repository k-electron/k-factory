# 720: the Compose keyboard test waits for the page to lay out

## Went well

- The failed value (611) was Compose's place with no keyboard, which showed at once the box was read before the page had laid out, not that the layout was wrong.

## Went badly

- The test read the box right after shrinking the visual viewport, though the app answers that resize with a React render a task later. Chromium on the build box never lost that race, so there is no Red.

## What review found (two passes)

- Standards: `expect.poll` on the bottom edge, no sleep or retry; the bound is unchanged.
- Spec: the test still fails if the page never fits above the keyboard.

## Findings that affect real use

- No. The page already fit above the keyboard; only the test was early.

## Did the UX drift?

- No.

## Did the docs drift?

- No.

## Change

- After a fake viewport change, wait for the layout the app derives from it before reading a box.
