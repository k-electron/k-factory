/**
 * How a sub-issue of an Idea's Issue is read (#91, Flows model in #98). Matt Pocock's
 * `/wayfinder` files each decision as a sub-issue labelled with its kind. A grilling, prototype
 * or research decision becomes a child Idea on the Flow that answers it; one labelled `idea`
 * is a child Idea too, placed by its `stage:` label like any Issue. Anything else, a `task`
 * included, is a Ticket on the parent's checklist (#90).
 */

/** The Flow each kind of wayfinder decision runs, by its label. */
const DECISION_FLOWS: ReadonlyMap<string, string> = new Map([
  ["wayfinder:grilling", "Decide"],
  ["wayfinder:prototype", "Prototype"],
  ["wayfinder:research", "Research"],
]);

/** What a sub-issue is to its parent Idea, by its labels. */
export type SubIssueKind = { child: true; flow: string | null } | { child: false };

export function subIssueKind(labels: readonly string[], ideaLabel: string): SubIssueKind {
  for (const label of labels) {
    const flow = DECISION_FLOWS.get(label);
    if (flow) return { child: true, flow };
  }
  return labels.includes(ideaLabel) ? { child: true, flow: null } : { child: false };
}
