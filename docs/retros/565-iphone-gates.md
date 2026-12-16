# 565: the iPhone run gates a merge again

## Went well

- The flakes behind the Dec 13 switch were fixed one by one, each by waiting on the app's own state (`data-rested`, `transitionend`, an element's `animationend`, a still frame) rather than WebKit's late `getAnimations()` list or a fixed sleep.
- Undoing the switch was small: the job loses `continue-on-error`, `check` counts its result, and the gate drops the ticket 603 pass for a run whose only miss was an iPhone shard.

## Went badly

- Two of main's full iPhone runs after the fixes still failed once each (#715, #716). #716 is fixed; #715 (the sheet dropping for one frame as its slide ends) has no cause yet, so a red iPhone run can now hold a merge until it is found.

## What review found (two passes)

- Standards: no dead code left from the non-blocking rule; the jobs fetch stays for the ticket 608 no-runner check.
- Spec: every job, the iPhone's included, now fails `check` and the gate; the docs and ADR 0051 say so.

## Findings that affect real use

- Yes: a change that breaks the app in Safari now stops at its pull request instead of reaching the Owner's iPhone.

## Did the UX drift?

- No.

## Did the docs drift?

- No. CONTRIBUTING.md, ADR 0051 and the workflow's comments are updated here.

## Change

- If WebKit on the runner turns flaky again, fix the test's wait; don't make the job non-blocking.
