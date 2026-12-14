# Retro: ticket 592, the roadmap dashboard and the handoff leave the repo (this PR)

**Why**

The Owner doesn't want k-factory's own roadmap in the app: "I don't think I really care about
k-factory's own product roadmap to be a part of the k-factory app. That doesn't make any sense.
When I say I want to use k-factory to build k-factory, I mean that its source code will be a
workspace in its deployed instance and I will follow Matt's ai-dlc myself." And the handoff was
never a goal: "this hand off goal isn't some great meta point that you need to reinforce. It was
just for your fyi. Just keep developing k-factory to be a great ai-dlc orchestrator."

So tickets 576, 577 and 578 come back out: the generator, page, hooks and LaunchAgents in
`scripts/roadmap/`, their tests and e2e spec, the `pnpm roadmap` scripts, the uninstall step and
the macOS Host job's dashboard checks, the grill doc and the docs. Their retros stay as history.
The plan stays where it was, in `docs/roadmap/order.txt` and `ROADMAP.md`.

**Went well**

- The removal was mechanical: the dashboard touched the app in one import, in `uninstall`, and
  the Host job's checks were one block, so taking them out put both files back as they were
  before ticket 578.
- The order's new top was picked against one question, what most strengthens the Idea, grill,
  spec, tickets, build, review and retro flow and Sessions, and checked against every open
  issue's blocked-by links before it was written. Ticket 178 waits on spec 173, whose last open
  ticket is 468, so 468 and 173 moved up with it.

**Went badly**

- Three tickets, about 6,000 lines, were built and merged for a reading of "use k-factory to
  build k-factory" that the Owner never meant. The handoff had been framed as a goal in the
  order, the labels and the guides, and each ticket under it inherited that framing without the
  Owner being asked whether the roadmap belonged in the repo at all.

**Did the UX drift?** No screen of the app changed.

**Did the docs drift?** The builders guide, the labels doc, AGENTS.md, CONTRIBUTING.md and the
setup guide said how to run the dashboard and how the handoff phases worked; all changed here. A
test now holds that the order's phases are now, next, later and parked, and that neither the
order nor the guides that keep it plan around a handoff.

**One change for next time:** when a goal reads as a frame for other work (a "handoff", a
"milestone"), check with the Owner's own words that it is a goal before filing tickets under it;
a fact the Owner shares "for your fyi" isn't a plan.

The worktree and branch are cleared up with the merge.
