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
phase, and what each builder is doing. It is a development tool of this repo, not a screen of
the app (`scripts/roadmap/`; CONTRIBUTING, Everyday commands).

### Set it up on the Mac, once

In a k-factory clone on the Mac (the one `scripts/k-factory install` made will do), run
`pnpm roadmap install`. It adds two LaunchAgents beside the app's: one runs `pnpm roadmap tick`
every minute, which reads GitHub again when the last read is 2 minutes old, and one serves the
page on `127.0.0.1:7785`; both come back after a restart. It publishes the page on your tailnet
with `tailscale serve` on HTTPS port 8444, never the public internet, and leaves alone anything
else already on that port. It also adds the Claude Code hooks to `~/.claude/settings.json`
(a copy of the old file is kept beside it) so the Builders view sees subagents; they load with
the next session. The data is in `~/Library/Application Support/k-factory/roadmap`, the log in
`~/Library/Logs/k-factory/roadmap.log`. Every merge to `main` and every change to the order
shows within about 3 minutes, with nothing for anyone to do.

`pnpm roadmap uninstall` takes all of it away again, the data included (it is only a copy of
what GitHub and the worktrees say). `scripts/k-factory uninstall` does the same, so removing
k-factory leaves none of the dashboard behind. `pnpm roadmap status` prints what this Mac shows
on the Builders view.

### Open it

On your phone or any device on your tailnet, open `https://<your-host>.<tailnet>.ts.net:8444/`:
your Mac's tailnet name with port 8444 (Share, then Add to Home Screen, keeps it one tap away).
On the Mac itself, `http://127.0.0.1:7785/`. The refresh button at the top reads the data again;
the page also does so every minute.

### What each view means

- **Roadmap** (opens first): the one order, `docs/roadmap/order.txt`, top to bottom, with each
  item's type, status and workstream. Filters narrow it by type or workstream; a search finds an
  issue by number or words.
- **Builders**: each box and its agents, one per worktree or subagent, with the stage each is
  at (implementing, in CI, fixing CI, merging, done), its issue and PR, and whether it is still
  working.
- **Handoff**: the handoff goal and its two phases: what has to be done before it, and what is
  planned for after.
- **Summary**: how much of the roadmap is done, and how many agents are working, PRs are open
  and items are blocked or waiting on you, with each workstream's progress.
- **Workstreams**: the waves, and each workstream's queue across them, Now, Next and Later (the
  view once called Order).
- **Plans**: the maps and specs, with their tickets underneath.
- **PRs**: the open pull requests and their CI, and main's.

An issue's own page shows its lineage, children, blockers, pull requests and history. When
nothing has read GitHub for more than 10 minutes, a line at the top says so, rather than the page
looking current; `pnpm roadmap tick` refreshes it by hand.

### Build boxes

A build box runs the same scripts from its clone: `pnpm roadmap install --box box-2` (its own
name; the Mac is `main`) adds the hooks and starts a watcher that ticks every minute, which the
hooks restart if the box recycles. Run with `KF_ROADMAP_DIR` set, the box remembers that folder
for its hooks and watcher, so build boxes can keep writing where the cloud page reads until the
Mac's dashboard has taken over. `pnpm roadmap uninstall` stops the watcher and removes the
hooks, leaving a shared folder's data alone.
