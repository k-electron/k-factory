# Retro: ticket 657, the Idea's pull request shows its checks (this PR)

**Went well**

- Sized direct: one read on the sync's existing pull request path, one line on an existing row.
  The fake GitHub gained the check-runs route with GitHub's own shape (`total_count`,
  `check_runs`, paging), so the roll-up is tested against what the real API returns.
- Each page of check runs goes through the same ETag cache as the pull request, so a sync that
  finds nothing new costs no rate limit.

**Went badly**

- The first Green read old pull requests kept in the store as having no `checks` field, which
  the type said could not happen. A second Red pinned it (a pull request kept by an older
  version reads as none until the next sync) before the Green that fixed it.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: no new smell from the baseline. `LinkRow` gained one optional flag for a danger
  second line rather than a class name, so callers can't pass arbitrary styling.
- Spec: each criterion is met. The ticket asked for "the status colours"; ADR 0046 keeps status
  colour for what needs the Owner, so only failing is red, and passing and running stay muted.
  Checks show on a second line under the PR, the state staying at the row's end; the link's
  name says them after the state.

**Findings that affect real use:** none to file. GitHub's older commit statuses (the Statuses
API) are not read, only check runs, which is what GitHub Actions reports.

**Did the UX drift?** No: the row adds one quiet line, red only when a check fails.
