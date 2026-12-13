# Retro: ticket 391, the phone specs run in WebKit on an iPhone too (this PR)

Grilled in `docs/grills/2026-12-13-iphone-webkit.md`. It first carried its own installer for
#489; #507 closed #489 on `main` first, so the merge took `main`'s apt step for both browser jobs
and dropped this PR's.

**Went well**

- The blast-radius plan took the iPhone run as one more selection beside the e2e one, so the
  rule for each kind of file stayed in one place and every rule got a test on made-up paths.
- Running the failing specs in Chromium at the iPhone's 390 x 664 and 3x, with a throwaway
  local config, split the first run's 73 failures into what was the screen and what was the
  engine without WebKit on the build box: the long conversation's answers and the near section
  were the screen, the section's address and the meter's ticks the engine.

**Went badly**

- #489 was fixed twice at once: this PR's installer and #507's apt step. Searching open PRs for
  the issue's number before taking a side issue on would have found #507.
- WebKit can't be downloaded on the build box, so every WebKit answer took a full GitHub run of
  about nine minutes, and the runs' artifacts can't be fetched from here, only their logs.
- A first fix for the meter's ticks, centring the line without a transform, passed Chromium at
  3x and broke it at the Pixel's 2.625x; it was taken back and became #510.
- The PR's own run failed once in WebKit on a text's backdrop: the page screenshot clipped to
  the text's box fell outside the picture, because the box was read a step after the scroll.
  `backdropContrast` now takes the text's own screenshot, which scrolls and reads its box in
  one go. A local run with all seven specs that use it also missed the running dot's ripple
  once under load; alone it passed five times and CI never showed it, so no issue.
- WebKit on GitHub's runner is flakier than the first runs showed: the third run failed five
  tests that had passed the run before, in ways that hang on timing or on WebKit's own scroll
  arithmetic. Each is tagged Chromium-only with its issue named (#519 the Reading view's place
  moves 2 px, #520 the motion recorder can miss a short fade, #521 a refresh may fade a Home
  card in again), by the grill's call on WebKit's own failures; they still run on the Pixel.
- The fourth run failed three more on the iPhone. Home's first-run picture was still listed
  as drawing after a fixed 900 ms wait: WebKit keeps a finished entrance that holds its last
  frame in `getAnimations()`, and can start one late. The test now waits for each entrance to
  finish and counts only those still playing. `needs-you-phone`'s first test is not a WebKit
  fault but the iPhone's width: at 390 px only the shown Flow's tab fits beside More, so the
  Bell's Flow goes under More with no sign on it. That is the app's, open as #535 and ranked
  next in the roadmap; the test runs on the Pixel until #535 fixes it. Compose's Send test ran
  out its 30 s once with no step named (#536, a flake until a trace says otherwise).
- The fifth run failed three tests that had never run in WebKit before or had passed: two came
  from PRs merged to main without the iPhone job (Workspace overrides, since you last looked),
  which is the gap this ticket closes. Each is tagged with its issue: #538 (the Stage Combobox's
  list may stay over the page after a pick on an iPhone, which would be the app's), #539 (the
  test goes Back before the page heard of the Move), #540 (a sheet-top sample 444 px off).
  ROADMAP.md and order.txt rank them right after this ticket, with #537 (a long-frame flake on
  the Pixel, found on PR #525), and drop the issues that have closed.
- The sixth run failed one: Home's Workspace picture under reduced motion, where the recorder
  missed the dot's short fade, as #520 already says of WebKit. Tagged with #520 like the others.
- The seventh run failed two on the iPhone and one on the Pixel. The line's draw-in read its
  later Stops' delays as -1, the same recorder miss as #520 (a delayed rise ended before WebKit
  sent its event), so both scheme variants carry #520's tag. A Missing Workspace's Badge was not
  found once; it is new as #542 and tagged, ranked seventh in place of #537, which closed. The
  Pixel's failure was #538's test closing the sheet on Escape, so #538 is likely not WebKit's
  alone; it did not repeat locally in 84 runs, and the next push is its one re-run.
- The eighth run passed everything but this PR's own `drawn()` wait in the empty-state test:
  WebKit cancelled a picture entrance while it was awaited, and a cancelled animation rejects
  its `finished`. The wait now counts a cancelled entrance as done, and the test cancels one
  itself, so Chromium checks that path on every run. The Pixel's #538 test passed.
- Tagging a test reindents its whole body (the details argument moves it onto its own lines),
  so the diff looks larger than the change; `git diff -w` shows the few words added.

**What review found** (two passes, one after the other, each from a fresh read of the diff; no
sub-agent tool here)

- Standards: `e2e/engines.ts` said an app failure in WebKit is never tagged, while #509 and #510
  are, by the grill's call (fixed: it says when). Judgement calls kept: the walk's file pattern
  is written in both `playwright.config.ts` and the plan, as retro 284 already chose (one
  matches a path, one a name); the `"walks"` marker in the plan's needs stands for whichever
  walks exist, which only `testPlan` knows.
- Spec: every criterion met; the CI time is in the PR. Beyond the ticket, at first: an installer
  for #489, dropped for #507's when `main` closed it first.

**UX drift:** none in the app. Two WebKit-only gaps the Owner's iPhone may show are open as
#509 (a section's address lands short) and #510 (the plan meter's ticks read under 3:1), and
#519 (the Reading view's place may move 2 px as a turn lands) and #521 may be ones too, and
#535 (on a 390 px iPhone a second Flow's Bell folds under More) is one.

**Way through:** no Storyboard moves. The walks run in WebKit as before, now in the iphone job.

**Did the docs drift?** CONTRIBUTING.md, ADR 0051, `docs/agents/ux.md` (where the WebKit walk
pictures are) and the comments in `ci.yml` and `playwright.config.ts` change here. The branch and
worktree go with the merge.
