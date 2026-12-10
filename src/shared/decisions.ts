/**
 * The Flows that answer a wayfinder decision (#91, Flows model in #98), by the label Matt
 * Pocock's `/wayfinder` files the decision with.
 */
export const DECISION_FLOWS: ReadonlyMap<string, string> = new Map([
  ["wayfinder:grilling", "Decide"],
  ["wayfinder:prototype", "Prototype"],
  ["wayfinder:research", "Research"],
]);

/** The Flows a decision can run on, Decide first, as grilling is what wayfinder files most. */
export const DECISION_FLOW_NAMES: readonly string[] = [...DECISION_FLOWS.values()];
