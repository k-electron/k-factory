# Retro: issue 380, the History's times were a full locale date and time (this PR)

**Went well**

- The words already existed in two places: `ago()` for status lines and the Version card's
  en-GB day. `timeWords` joins them, so the History says a time as the rest of the app does.
- The unit test builds its times in local time, so its words hold in any time zone the runner
  has.

**Went badly**

- The History shipped with `toLocaleString()`, which reads as the browser's locale
  ("12/13/2026, 1:12:02 AM"), seconds included, though design language 4 had the rule; no test
  looked at the time's words until now.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: none. `timeWords` sits beside `ago` in `ago.ts`, which owns the app's time words;
  24-hour times match 4's clock times ("until 14:20").
- Spec: the rule is met. The words are drawn when the sheet renders, as every status line's
  "ago" is; a sheet left open keeps "3 min ago" until it draws again, as they do.

**UX drift:** none: History rows now keep design language 4's Time rule.

**Way through:** no Storyboard step changes; the row's time is shorter, so it fits the row on a
phone at any hour.

**Did the docs drift?** The guide's Review page now says how a row's time reads. The branch and
worktree go with the merge.

**Change**

- A new place that shows a time uses `ago.ts`'s words, never `toLocaleString`.
