# Retro: Home's since-you-last-looked tests wait for the page to read the Move (#539)

## What changed

`e2e/since-last-look-phone.spec.ts` made a Move while the page sat on Settings, then went Back.
Home counts what moved once per visit, so a page that had not yet read the Move drew Home without
"Since you last looked", which WebKit on GitHub's runner did once (PR #511). The tests now wait
for a state read that has the Idea at Spec before going Back, and every state read after the
Owner leaves Home is held a second, so Chromium shows the slow page on every run. The reduced-
motion test runs on the iPhone again, untagged.

**Calls:** the test's, not the app's: a person's thumb can't come Back before the change stream
has told the page, as the issue said. The held second stays in the test: it is what the wait is
for, and costs each of the four tests about a second.

**Order:** #539 moves to second in `order.txt` and ROADMAP.md, ahead of #536 and #538: it was
done and waited only on #511, while those two need WebKit's failure details, which the build box
can't download. #391 leaves the list, closed by #511.

**What went well:** a one-second hold on `/api/state` reproduced the WebKit failure in Chromium
at once, so the Red is the same failure as the runner's.

**What went badly:** the first commit fixed the test with no Red; it was rebuilt as Red, then
Green, before it was pushed.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: `heardAt` reads `/api/state` through `waitForResponse` and the shared `AppState`
  type, as other specs do; no smell added.
- Spec: the test waits until the page has heard of the Move before going Back, and the
  `@chromium-only` tag is off.

**UX drift:** none; the app is unchanged.

**Way through:** no step changes.

**Did the docs drift?** No guide or design page covers the test. ROADMAP.md and `order.txt`
change together here. The branch and worktree go with the merge.

**Change**

- A test that makes a change while the page is elsewhere waits until the page has read it before
  coming back, rather than counting on the runner's speed.
