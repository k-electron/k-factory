/**
 * How a sub-issue of an Idea's Issue is read (#91, Flows model in #98). Matt Pocock's
 * `/wayfinder` files each decision as a sub-issue labelled with its kind. A grilling, prototype
 * or research decision becomes a child Idea on the Flow that answers it; one labelled `idea`
 * is a child Idea too, placed by its `stage:` label like any Issue. Anything else, a `task`
 * included, is a Ticket on the parent's checklist (#90).
 */
import type { Label } from "./stage-label.ts";

/** The Flow each kind of wayfinder decision runs, by its label. */
const DECISION_FLOWS: ReadonlyMap<string, string> = new Map([
  ["wayfinder:grilling", "Decide"],
  ["wayfinder:prototype", "Prototype"],
  ["wayfinder:research", "Research"],
]);

/**
 * The `wayfinder:` label of a decision run on the Flow named `flowName`, as `/wayfinder` files
 * one (#91), or undefined if that Flow doesn't answer decisions.
 */
export function decisionLabel(flowName: string): Label | undefined {
  for (const [name, flow] of DECISION_FLOWS)
    if (flow === flowName)
      return {
        name,
        color: "5319e7",
        description: `A ${flow} decision on a wayfinder map`,
      };
  return undefined;
}

/** What a sub-issue is to its parent Idea, by its labels. */
export type SubIssueKind = { child: true; flow: string | null } | { child: false };

export function subIssueKind(labels: readonly string[], ideaLabel: string): SubIssueKind {
  for (const label of labels) {
    const flow = DECISION_FLOWS.get(label);
    if (flow) return { child: true, flow };
  }
  return labels.includes(ideaLabel) ? { child: true, flow: null } : { child: false };
}
