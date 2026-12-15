# Retro: ticket 509, a Design language section's address landed short of it in WebKit (this PR)

**Went well**

- A best guess from the test's own steps found the cause without a WebKit run here: the test
  opens the page, then changes only the address. The page draws its parts one by one (ticket
  284), so on a slower engine the part the address names wasn't drawn yet, and the landing found
  nothing to go to. A 20x CPU throttle in Chromium showed the same, every time.
- The fix already existed for the Sections index (issue 407); it moved into `useGoToSection`, so
  an address and a tap both draw the page whole first.

**Went badly**

- Issue 407 fixed one way to reach a section and not the other; the hook's address landing never
  had a slow-phone test.
- The heading-link test read "settled" from two alike reads, which a glide can give mid-way; it now
  waits for the glide to play out.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: `drawAll` was a new function each render, which would have made the address landing
  run on every render; it now keeps one identity.
- Spec: both tests run in WebKit again, untagged.

**Findings that affect real use:** fixed here; on a phone, a shared link to a section opened
while the page was still drawing left the page at its top.

**Did the UX drift?** No.

**Did the docs drift?** No: the hook's own comment says it. The branch and worktree go with the
merge.

**Change**

- None.
