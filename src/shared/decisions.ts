/**
 * The Flows that answer a wayfinder decision (#91, Flows model in #98), by the label Matt
 * Pocock's `/wayfinder` files the decision with.
 */
export const DECISION_FLOWS: ReadonlyMap<string, string> = new Map([
  ["wayfinder:grilling", "Decide"],
  ["wayfinder:prototype", "Prototype"],
  ["wayfinder:research", "Research"],
]);

/** Whether the Flow named `flowName` answers decisions, so a decision can be added on it. */
export function isDecisionFlow(flowName: string): boolean {
  return [...DECISION_FLOWS.values()].includes(flowName);
}
