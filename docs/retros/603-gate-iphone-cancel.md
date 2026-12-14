# Retro: ticket 603, the merge gate passes a run cancelled only by a non-blocking iPhone shard (this PR)

**Went well**

- The fix stayed in the gate's pure verdict, so it was tested on made-up runs and jobs, and tried
  for real on PR 601's run before it was committed: it read the jobs and passed it, naming the two
  iPhone shards that missed.

**Went badly**

- PR 601 sat blocked for half an hour on a run whose own `check` job had passed. The iPhone job
  was made non-blocking with `continue-on-error`, which covers a failure but not a time limit:
  GitHub marks a run with a cancelled job cancelled. The gate read only the run's conclusion,
  so the rule held in `ci.yml` and broke in the gate.
- The same run's first attempt lost an e2e shard to a slow Ubuntu mirror while it installed the
  browsers' libraries (#602), which took the one re-run the rules allow.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the non-blocking rule is one named test (`nonBlocking`) beside `check`'s name, both
  read from `ci.yml`'s own comment; the jobs are asked for only of a finished CI run that didn't
  succeed, so a passing run costs no extra call.
- Spec: the three acceptance criteria hold: the iPhone-only cancel passes and names its shards; a
  blocking job cancelled or `check` not a success still fails; CONTRIBUTING and ADR 0051 say how
  the gate reads a run.

**Findings that affect real use:** the slow mirror, filed as #602.
