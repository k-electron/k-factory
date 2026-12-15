# Retro: ticket 608, a job GitHub never ran says so (this PR)

**Went well**

- The API answered what the ticket asked. The three cancelled `macOS Host` jobs each started and
  ended exactly 15 minutes apart with an empty `runner_name`. That held when the job's own limit
  was 60 minutes, so the 15 minutes is GitHub's queue, not this repo's `timeout-minutes`.
- The fix is the ticket's second way: the run says plainly that no runner came, and nothing
  retries until green. `check` puts an error line on the run, and `pnpm pr:gate` names the job.
- Both are tested without GitHub: the gate's verdict as a pure function, and the CI script with
  a stand-in `gh`.

**Went badly**

- The first gate change read a job with no `runner_name` field as having no runner, which broke
  ticket 603's test, whose made-up jobs have none. Only an empty or null name counts now.
- `check` had no checkout, so the script needed one. It checks out only that file.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the script sits beside the other `ci-*.sh` scripts, with the same header. The job
  asks only to read actions.
- Spec: the ticket's other question, whether a pinned `macos-15` gets a runner more reliably, is
  open. The last ten main runs all got one, so a change of image couldn't be judged.

**Findings that affect real use:** none.

**Did the UX drift?** No; this is CI only.
