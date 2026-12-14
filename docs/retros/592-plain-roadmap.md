# Retro: ticket 592, the roadmap dashboard and the handoff leave the repo (this PR)

**Why**

The Owner doesn't want k-factory's own roadmap in the app: he has no interest in having k-factory's own product roadmap inside the k-factory app, which to him makes no sense; by using k-factory to build k-factory he means that its source code becomes a workspace in its deployed instance, and that he himself follows Matt Pocock's ai-dlc. And the handoff was
never a goal: the Owner said the handoff was only background for the builder, not a larger point to keep reinforcing, and that the work should simply keep making k-factory a great orchestrator for the AI development lifecycle (ai-dlc).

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

- Three tickets, about 6,000 lines, were built and merged for a reading of the Owner's aim of building k-factory with k-factory itself that the Owner never meant. The handoff had been framed as a goal in the
  order, the labels and the guides, and each ticket under it inherited that framing without the
  Owner being asked whether the roadmap belonged in the repo at all.

**Did the UX drift?** No screen of the app changed.

**Did the docs drift?** The builders guide, the labels doc, AGENTS.md, CONTRIBUTING.md and the
setup guide said how to run the dashboard and how the handoff phases worked; all changed here. A
test now holds that the order's phases are now, next, later and parked, and that neither the
order nor the guides that keep it plan around a handoff.

**One change for next time:** when a goal reads as a frame for other work (a "handoff", a
"milestone"), check with the Owner's own words that it is a goal before filing tickets under it;
a fact the Owner shares only as background for the builder's information isn't a plan.

The worktree and branch are cleared up with the merge.
