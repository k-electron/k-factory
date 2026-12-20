# 17. Small work runs /implement on its own line

Amends ADR 0010: there are eight default Flows, and Stages can share Route names.

Amended by ADR 0071: Review is no longer a default Stage, so Small and Triage run Implement → Retro, and its two "Changes requested" Routes are gone. The rule for Routes that share a name stays.

Amended by ticket 744: before the first install, the upgrades that carried older installs onto today's defaults were dropped, with the frozen defaults they read. A new install writes today's Stages, Routes and Flows once, at today's schema, and a database older than schema 15 is refused.

Three kinds of work have no tickets:

- a triaged Issue;
- an Idea that grilling shows is small;
- a wayfinder map that turned out small.

All three landed on Build, which runs `/implement-spec`, a skill that expects tickets. Matt Pocock's `/ask-matt` sends them to `/implement` instead. After grilling, work that isn't multi-session gets "**`/implement`** right here", and triage "produces agent-ready issues, which **`/implement`** later picks up". (#100)

## Decision

- **Implement Stage.** A new Implement Stage runs `/implement {{issue}}`. It is Fresh, with Build's Launch options. The Owner said that implement and implement-spec start a fresh agent, though Matt implements in the grilling's own context.
- **Small Flow.** A new Flow, Small (sky), runs Grill → Implement → Review → Retro. It comes second, after Grill: it is the main flow's other path after grilling, and Grill is the interchange where the two part.
- **Where small work goes.**
  - Grill's "Small: build it now" and Wayfind's "Turned out small" go to Implement. Neither line goes through Implement, so the first-Flow rule puts the Idea on Small.
  - Triage's line runs Triage → Implement → Review → Retro, and "Ready for an agent" goes to Implement, so a triaged Issue stays amber.
- **Changes requested.** Review keeps "Changes requested" → Build and gains "Changes requested" → Implement.
  - Of Routes that share a name, an Idea is offered the one whose target is on its **Flow**, or the first when none is.
  - The board already draws only the Routes on a line.
  - Unnamed Routes read as their targets, so each is always offered.
- **Existing installs (ADR 0009's rule).**
  - Implement is added after Build, with its Route to Review.
  - The three small-work Routes move to Implement only where they still go to Build under their default names.
  - Review gains its way back to Implement only where "Changes requested" → Build is still there.
  - The Flows are redrawn. Flows can't be edited yet, so nothing of the Owner's is lost.
  - An Idea whose line no longer reaches its Stage joins the first line that does. Before this, an Idea on Triage at Build moves to Grill.
- **Migration 7 stays as it ran.** #99's defaults are frozen as `MATT_FLOWS_STAGES`, `MATT_FLOWS_ROUTES` and `MATT_FLOWS` for migration 7, as ADR 0010 asked.

## Considered Options

- **Routes that name the Flow they go to.** Rejected: some line still has to go through Implement. A small Grill Idea would otherwise sit on a line that doesn't reach its Stage, which ADR 0010 rules out.
- **Implement on the Grill line.** Rejected: a line is drawn in order, so Implement would read as a stop between Tickets and Build, or between Grill and Spec.
- **Implement only on the Triage line.** Rejected: a small Grill Idea would go onto Triage's amber line, which says something false about where it came from.
- **One Build Stage whose Prompt picks `/implement` or `/implement-spec` by whether the Idea has tickets.** Rejected: Prompts are plain templates the Owner edits, and the choice would be hidden from the board.

## Consequences

- With eight lines, a 1280×800 desktop shows fewer lines without scrolling. Diagnose, now fifth, sits below the fold.
- When the Owner renames one "Changes requested" Route, the other is the only Route with that name, so it is offered on every line.
- An install that already had a Stage named Implement keeps it, Prompt and all, and the small-work Routes and the Small line use it.
- Triage's line swaps Build for Implement even where the Owner renamed "Ready for an agent". That renamed Route still goes to Build, which the line no longer reaches, so taking it moves the Idea onto Grill's line.
- Where the Owner deleted Build, Implement is still added and the Small line drawn, but no Route leads to it.
