# Builders guide: filing work, keeping the order, working in parallel

How issues are filed, linked, labelled and ordered, so the roadmap can be run from this repo by
the Owner or any Session. The labels are in `docs/agents/triage-labels.md`; the routes and the
working rules are in `AGENTS.md`.

## Filing an issue

- **One kind of work:** exactly one `type:` label, plus `size:`, `track:` and `wave:`, and the
  handoff mark (below). Without a `type:` the dashboard guesses one and marks it "(inferred)".
- **Its parent:** an issue born from a PRD, map, grill, research, prototype or spec is a native
  GitHub sub-issue of it (`POST repos/k-electron/k-factory/issues/<parent>/sub_issues`, with
  `sub_issue_id` set to the child's numeric id), and its body starts with:

  ```md
  ## Parent

  #<parent>
  ```

  A spec born from a grill is the grill's sub-issue; its tickets are the spec's. One parent per
  issue.
- **What it waits on:** a `## Blocked by` section in the body naming each blocker as `#<n>`,
  plus GitHub's native blocked-by link (`POST .../issues/<n>/dependencies/blocked_by`), so the
  order can't put it first.
- **A flaky check** gets its own `type:flake` issue with what failed, where and how often, and
  a real fix; never a retry until green.
- **File only what affects real use** (`AGENTS.md`): an obscure edge case goes in the retro.
- Public text only: "the Owner", placeholders, no real hostnames, logins or paths
  (`docs/agents/docs.md`).

## The handoff

`goal:handoff` is on exactly one issue. Work before it is `phase:pre-handoff`, the Owner's
roadmap after it `phase:post-handoff`; a child takes its parent's mark, and whatever the goal
waits on counts as before it without a label, so mark post-handoff work explicitly and link
pre-handoff work under the goal. The dashboard lists "Order problems": an item before the
handoff that waits on one planned after it. `parked` takes an item out of the order until the
Owner brings it back.

## The single order

`docs/roadmap/order.txt` is the one roadmap: every open issue, one per line, first line first
in line. A line counts only when it starts with `#<number>`; the rest of it is free text, and
other lines (headings, blank lines, `#` comments) are ignored. Its lines read:

```
#<issue>  <rank>  <type>  <phase>  <title>
```

`ROADMAP.md` lists the same items in the same order for reading; change both together.

- Work runs down it from the top. An item never comes before an issue it is blocked by.
- The pull request that changes the plan changes the order: a new issue goes in at its place, a
  closed one comes out in the PR that closes it, so the order on `main` is always the plan.
- An open issue the file leaves out shows under "Not in the order yet"; a closed one left in
  shows under Done. One line per issue.
- Without the file, the dashboard falls back to `rank:<n>` labels, then to waves and blockers.

## Working in parallel

- **One item builds at a time, down the order;** within it, work runs in parallel and is
  pipelined: the next item's grill or tickets can start while the current one is in CI.
- **One worktree per branch,** each its own folder, since runs in one checkout share `dist/web`
  and `test-results/`. Branches are named for their issue and route: `ticket-<n>-<slug>`,
  `direct-<n>-<slug>`, `grill-<n>-<slug>`. The worktree and branch go in the same step as the
  merge.
- **Local checks beside CI:** the pre-push hook runs `pnpm check:changed` in one of a few local
  slots, and GitHub CI gates the merge (`pnpm pr:gate <PR>`, ADR 0051). One PR in CI at a time
  keeps the runners' verdicts quick.
- **One `/implement-spec` agent per ticket;** two grills that would decide the same thing are
  settled before both start.
- **A pull request** says `Closes #<n>` for each issue it finishes, has its docs, its retro
  (`docs/retros/<n>-<slug>.md`) and a "Calls" section, and merges when the gate passes on its
  head commit.

## The dashboard

The roadmap dashboard reads the labels, the sub-issue and blocked-by links, the pull requests
and their CI, and `docs/roadmap/order.txt` on `main`, and shows each issue's place, type and
phase. Its generator, worktree scan and page run from the repo: `pnpm roadmap` and
`pnpm roadmap:serve` (CONTRIBUTING, Everyday commands). The page opens on Roadmap, the one
order; Builders shows each box's worktrees, Handoff the goal's two phases, Summary the totals,
Workstreams each track's queue (the view once called Order), Plans the maps and specs, and PRs
the open pull requests. Past 10 minutes without a read of GitHub it says so at the top. Its
refresh by itself on the Owner's Mac follows in #578.
