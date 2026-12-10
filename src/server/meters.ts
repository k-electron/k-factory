/**
 * What a Session's status line reported (ticket 166): its context fill, and the plan's usage
 * windows. The JSON is Claude Code's, as documented; anything missing, null or not a number
 * reads as no reading, never as 0.
 */
import type { ContextReading, PlanWindows, UsageWindow } from "../shared/api.ts";

/** The plan's windows as one Session's status line last reported them. */
export interface PlanReading extends PlanWindows {
  /** When it was read, in ms since the epoch. */
  readAt: number;
}

/** What one status line reading holds. */
export interface StatusReading {
  context: ContextReading | null;
  /** Null when it carried no window: no subscription, or no response yet. */
  plan: PlanReading | null;
}

const NO_READING: StatusReading = { context: null, plan: null };

/**
 * Reads the status line JSON `json`, taken at `readAtSeconds` (epoch seconds, as `date +%s`
 * prints them). Empty or unreadable input is no reading.
 */
export function readStatus(json: string, readAtSeconds: string): StatusReading {
  const seconds = Number(readAtSeconds);
  if (json === "" || readAtSeconds === "" || !Number.isFinite(seconds)) return NO_READING;
  let status: Record<string, unknown>;
  try {
    status = object(JSON.parse(json)) ?? {};
  } catch {
    return NO_READING;
  }
  const readAt = seconds * 1000;
  return {
    context: contextOf(object(status.context_window), readAt),
    plan: planOf(object(status.rate_limits), readAt),
  };
}

function contextOf(
  window: Record<string, unknown> | undefined,
  readAt: number,
): ContextReading | null {
  const usedPercentage = number(window?.used_percentage);
  const tokens = number(window?.total_input_tokens);
  const windowSize = number(window?.context_window_size);
  if (
    usedPercentage === null ||
    tokens === null ||
    windowSize === null ||
    windowSize <= 0
  ) {
    return null;
  }
  return { usedPercentage, tokens, windowSize, readAt };
}

function planOf(
  limits: Record<string, unknown> | undefined,
  readAt: number,
): PlanReading | null {
  const fiveHour = windowOfStatusJson(object(limits?.five_hour));
  const sevenDay = windowOfStatusJson(object(limits?.seven_day));
  return fiveHour || sevenDay ? { fiveHour, sevenDay, readAt } : null;
}

/** A usage window from the status line's JSON, where `resets_at` comes in epoch seconds. */
function windowOfStatusJson(
  window: Record<string, unknown> | undefined,
): UsageWindow | null {
  const usedPercentage = number(window?.used_percentage);
  const resetsAt = number(window?.resets_at);
  if (usedPercentage === null || resetsAt === null) return null;
  return { usedPercentage, resetsAt: resetsAt * 1000 };
}

function object(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function number(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
