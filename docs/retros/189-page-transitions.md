# Retro: #189, pages move like pages (PR #274)

**Went well**

- Every page change goes through one function, `changePage` in `pageTransition.ts`, and all of its look lives in `index.css` under `html[data-page-move]`, so ticket 249's rise can restyle the same transition rather than add a second one.
- Which way a change goes is two small pure functions in `route.ts` (`pageOf`, `stepBetween`) with vitest cases, so Back, Up and the app's own steps were settled before any e2e ran.
- The e2e counts what the Owner sees: exactly one transition per page change, the TopBar shared and still, no transition for a sheet or a browser's own swipe back, and a layout shift under 0.001 for a Move whose state comes late.

**Went badly**

- Chromium takes no taps while a View Transition runs, so the first load's fade had to become an overlay instead, and the e2e helpers that open a Session now wait out the 300 ms change.
- The review found the first load's fade ran at `close`, not at `open` as design language 1.6 rule 9 says, and two acceptance lines (the panel's width from the start, the Skeleton after a second) with no test; each was fixed test-first before the merge.
- The PR waited on #275 (visual flair), which also restyles `index.css`, and was merged after it, so both looks met only at the merge.
- It then sat open while main gained PR-scoped GitHub CI (ADR 0051) and the public-text and docs-link checks; the final merge of main was clean, and since the PR changes app code, its GitHub run is every browser spec. That run caught a Reading view test reading the Owner's place while the opening's items still rose (issue 325); the test now waits for the rises to end, with its 1 px limit kept.

**UX drift:** none. No new control: a page change is motion at the `open` and `close` tokens, Back and Up stay where they were, and design language 1.6 says how pages cross over and why fonts don't reflow.

**Clear-up:** GitHub deletes the head branch on merge; the worktree and local branch go in the same step (ADR 0049).

**Change**

- When two open PRs both restyle `index.css`, the one that moves things merges second and runs the other's motion e2e before its gate.
