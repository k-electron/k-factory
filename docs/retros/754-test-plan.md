# Retro: issue 754, test picking cut to three rules (this PR)

**Went well**

- `scripts/test-plan-lib.ts` went from 549 lines to about 350, and its test from 731 to about
  320. The rules now fit in a sentence: docs run lint and every unit test; a unit test runs
  itself, and a browser spec, its snapshot or a helper the specs that use it; anything else
  runs everything.
- Gone: the repo-reader search over every unit test's source, the separate lists for
  "everything" and for WebKit's own setup, the walks-only WebKit rule for app code, the
  docs-screenshot and `osv-scanner.toml` rules, and the special case for deleted files.
- The grill ran without the Owner, as small decisions do. Docs run every unit test rather than
  none, because tests like the roadmap check read docs by path, and finding those tests from
  their source was its own rule set.

**Went badly**

- A first cut sent a changed unit test to "everything". That would have run every browser
  spec for a one-line test fix, so a unit test runs itself again.
- A first cut also ran every unit test for a docs-only push locally, against the Owner's
  Dec 12 ask that a docs push run lint alone. Locally it now runs lint alone and leaves the
  unit tests to GitHub's run of the pull request.

**What review found:** the plan, check-changed and ci-local tests pass (55), with lint, both
typechecks and the full unit suite. Two things stayed, by choice: the Claude Code and Host
file lists, since a job-level path filter needs a third-party action or a workflow the merge
gate can't see; and the browser shard count picked by how many specs run, since a fixed count
would start eight browser jobs for a one-spec change.

**Findings that affect real use:** app code now runs every phone spec in WebKit on each pull
request, not only the walks. A Safari-only break shows before the merge rather than on `main`
one merge later, which suits a phone-first app. The cost is more WebKit runs per PR, in
parallel shards, so more chances for a WebKit flake to hold a merge. If that starts to happen
often, the fix is the flake, not a narrower rule.

**Did the UX drift?** No; nothing the app draws changed.

**Did the docs drift?** ADR 0051, CONTRIBUTING.md and the workflow's comments now describe
the three rules, updated in this PR. The branch and worktree go with the merge.

**Change**

- None.
