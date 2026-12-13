# Retro: the shift check starts after the page has drawn (#494)

## What happened

`e2e/compose-phone.spec.ts` ("sending a message that wraps gives the field's height back without
moving the page") failed on GitHub several times on 13 December, always with the same score,
0.00889817415659632, and never in 120 loaded local runs.

## Cause

The score is exactly what the Compose field scores when it changes height by its 46 px with no
glide. Turning the glide off locally gave the same number to the last digit, and so did one run
where the field's growth from the typed message was drawn just after the check began. The page
was fine: `shiftDuring` started its observer while the field's growth under `fill` was laid out
but not yet drawn, which a loaded runner allows, and counted typing as the Send's shift.

## Fix

`shiftDuring` now waits for two drawn frames before it watches, so only what moves during the
act counts. A spec in `e2e/motion-phone.spec.ts` lays out a change drawn in the next frame and
checks that it isn't counted, and that a change during the act still is. The threshold is
unchanged.

## Lessons

- An identical failing value across runs points at one specific event, not noise. Reproducing
  that exact number (here by turning the glide off) named the event in minutes.
- A measurement that starts with `page.evaluate` sees what the page draws next, not what
  Playwright last measured: wait for a drawn frame before starting one.

## Dropped as obscure

- The context meter's text node changing from 8% to 16% records a shift of 0.00001 on every
  send. It is far under the 0.001 rule and no one sees it.
- `e2e/reading-latest-phone.spec.ts:241` failed once in a 4-worker local run of all shift specs
  and passed 10 of 10 alone, with and without this change. It doesn't use `shiftDuring`.
