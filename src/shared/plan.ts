/**
 * The plan's usage as it stands at a moment (ticket 168): the rule the server answers with and
 * the app redraws by, so a page left open says what the server will say when next asked.
 */
import type { PlanUsage, UsageWindow } from "./api.ts";

/** A usage window at `now`: gone once its reset has passed, as Claude Code drops it. */
export function windowAt(window: UsageWindow | null, now: number): UsageWindow | null {
  return window !== null && window.resetsAt > now ? window : null;
}

/**
 * The plan as it stands at `now`: a window whose reset has passed is gone, and so is a limit
 * whose reset has passed. A limit with no reset known stands until a newer reading lifts it.
 */
export function planAt(plan: PlanUsage, now: number): PlanUsage {
  const { limited } = plan;
  return {
    ...plan,
    fiveHour: windowAt(plan.fiveHour, now),
    sevenDay: windowAt(plan.sevenDay, now),
    limited: limited && (limited.until === null || limited.until > now) ? limited : null,
  };
}
