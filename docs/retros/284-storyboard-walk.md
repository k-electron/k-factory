# Retro: ticket 284, a Storyboard walk steps through an Intent on a phone and pictures it (this PR)

**Went well**

- The walk helper's own test drives a page made for it, so each way a way through can drift
  (primary pushed down, a second default action, a tap added, a budget off, a gap closed, a move
  outside rule 1) is shown failing in seconds, without a Host.
- The first real walk earned its keep at once: Settings → Design rendered the whole specimen in
  the page transition's one frame, 100 to 200 ms headless, which no spec measured. The page now
  draws its first screen first and its parts after.
- Splitting a step's primary (its one default action) from the action that moves on lets a rare
  Intent pass through a place whose primary serves another Intent, as Home does for Intent 18.

**Went badly**

- WebKit isn't installed on the build box and this track installs nothing, so the WebKit walks
  ran only on GitHub; locally the config says so and walks in Chromium.
- The outside review needs a fresh-context sub-agent, and this session can't start one, so it is
  owed before the merge (`docs/agents/ux.md`: the builder never grades its own Storyboard).
- The Storyboard tickets (#285 to #288) add files without walks while the check asks every
  Storyboard for one; the check names the walks still to come by ticket, and #293 removes the list.

- The motion source scan went red on this branch when the Design page's note named a whole-property
  animation in words, and nothing ran it until the push's blast-radius plan did; the note was
  reworded, the scan left as it is.

- GitHub's first run failed the walk once at Home: it read the first screen's default actions as
  the heading showed, before the TopBar drew `+ Workspace`. A step now waits for its primary
  before it is judged, shown by a helper test with a primary that arrives late.

**What review found**

- Standards: the Design page named its three parts again beside `SPECIMEN_PARTS` (fixed); a
  line in `docs/agents/ux.md` ran long (fixed). Building the walk on Home also showed a leaving
  empty state's Button counted as a second default action; the helper now skips what is inert.
- Spec: everything asked for is in, the Design page's first-frame change is beyond the ticket's
  files but is what its walk's long-frame criterion needed (named in the PR's Calls).

- A second pass on both axes, by a session that built none of it: the walk helper looked up the
  action that moves on in two places (now one, `moveOnOf`); the walk's file-name pattern lives in
  both `playwright.config.ts` and the index check, kept apart because one matches a path and the
  other a file name. Spec: all in but the outside review, still owed before the merge.

**UX drift:** none in the way through; Storyboard 18 records the gaps already ticketed (#260,
#359, #356). The long first frame on the Design page was a missed rule 10 check, now held by
the walk.

**Did the docs drift?** No: CONTRIBUTING (install and `pnpm test:e2e`), the Storyboard index and
template, and the outside review's brief changed with the code. The branch and worktree go with
the merge.

**Change**

- A walk that crosses into a heavy page measures the move's long frames, so a page that renders
  whole in its transition's frame is caught by its Intent's walk, not by chance.
