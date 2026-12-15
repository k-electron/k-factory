/**
 * Carry on after limit (ticket 656, ADR 0062): once the plan's limit resets, a Session the limit
 * stopped, with nothing sent to it since, is sent these words once, so work the Owner already
 * sent goes on without the Owner looking.
 */
import type { PlanUsage } from "../shared/api.ts";
import { planAt } from "../shared/plan.ts";
import type { HeldSession } from "./tmux.ts";

/** What a Session the limit stopped is sent once the limit resets (#651). */
export const CARRY_ON_AFTER_LIMIT =
  "The plan's limit has reset. Carry on where you stopped.";

/** The newest stop on the rate limit, as the store keeps it: when, and the reset it waits for. */
export interface PlanLimit {
  at: number;
  until: number | null;
}

/**
 * Whether the limit has reset at `now`: its reset is known and has passed, and no window still
 * standing in the plan's newest reading is full. With no known reset it never has.
 */
export function limitHasReset(
  limit: PlanLimit | null,
  plan: PlanUsage,
  now: number,
): boolean {
  if (limit === null || limit.until === null || limit.until > now) return false;
  const standing = planAt(plan, now);
  return ![standing.fiveHour, standing.sevenDay].some(
    (window) => window !== null && window.usedPercentage >= 100,
  );
}

/**
 * Whether Session `held` is one to carry on: it runs, its turn is the Owner's and it isn't
 * Waiting, its last turn ended on the limit, and that stop is newer than the one it last
 * answered. Its last turn ended on the limit while its nudge count is still the one its stop
 * noted: a message sent to it since would have nudged. A pane with no such note, launched before
 * k-factory made one, is left alone.
 */
export function carriesOnAfterLimit(held: HeldSession, answered: number | null): boolean {
  const { state, turn, attention, limitedAt, limitedNudges, nudges } = held;
  if (state !== "running" || turn !== "yours" || attention === "waiting") return false;
  if (limitedAt === null || limitedNudges === null || limitedNudges !== nudges)
    return false;
  return answered === null || limitedAt > answered;
}
