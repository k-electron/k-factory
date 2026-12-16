# 710: the sheet slide checks hold at any frame rate

## Went well

- The frames that main's iPhone run printed showed the sheet behaving right: it kept its layer and transform until it arrived, then rested. Only the count of frames was short.
- The slide's own `transitionend` marks where it arrived, so every frame before it can be checked however few there are.
- A test that delays each frame by 150 ms plays the busy runner in Chromium, and failed the old count the same way.
- Putting back the bug from issue 540 (resting on `data-open`) still fails all three slide tests.

## Went badly

- #703 and #704 passed the iPhone run on their own PRs, which ran one shard, and failed on main's full run, which loads the runner more. A fix for a load-only flake needs the full run before it is called done.

## What review found (two passes)

- Standards: no sleep or retry; the wait is on the slide's end, a state the browser reports. The frame stub also stubs `cancelAnimationFrame` so the app's own cancels still work.
- Spec: the check still proves the sheet slides to its end with its layer, and rests with neither. It no longer depends on how many frames the runner draws.

## Findings that affect real use

- None. The sheet already behaved; the test counted frames.

## Did the UX drift?

- No. No screen changed.

## Did the docs drift?

- No.

## Change

- Before calling an iPhone load flake fixed, look at the next full run on main, not only the PR's run.
