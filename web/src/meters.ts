/**
 * Meters (ticket 167): a level against a limit, neutral until it passes its first line. Context
 * fill and plan usage share the Meter and differ only in their lines, which are the Owner's
 * (Dec 10): context turns amber at 15% and red at 25% and usage steps up at 75% and again at 90%.
 */
import type {
  ContextReading,
  PlanUsage,
  Session,
  UsageWindow,
} from "../../src/shared/api.ts";

/** Where a meter turns: attention from the first line, danger from the last, in percent. */
export interface MeterLines {
  attention: number;
  danger: number;
}

export type MeterLevel = "neutral" | "attention" | "danger";

export const CONTEXT_LINES: MeterLines = { attention: 15, danger: 25 };
export const PLAN_LINES: MeterLines = { attention: 75, danger: 90 };

/** How a whole-number `percent` stands against `lines`. */
export function meterLevel(percent: number, lines: MeterLines): MeterLevel {
  if (percent >= lines.danger) return "danger";
  if (percent >= lines.attention) return "attention";
  return "neutral";
}

/** What context fill at each level asks of the Owner; nothing while it is low. */
export const CONTEXT_WORDS: Record<MeterLevel, string | null> = {
  neutral: null,
  attention: "Filling up",
  danger: "Start fresh soon",
};

/**
 * A Session's context fill as a whole percent: its tokens' share of the model's whole window
 * (design language 3.2), the same for every model. Claude Code's own `used_percentage` is a
 * share of its auto-compact window, which moves with settings. Null before the first reading.
 */
export function contextFill(reading: ContextReading | null): number | null {
  if (!reading) return null;
  return Math.round((reading.tokens * 100) / reading.windowSize);
}

/** The context's level words at `fill`, or null while it is low or unread. */
export function contextWords(fill: number | null): string | null {
  return fill === null ? null : CONTEXT_WORDS[meterLevel(fill, CONTEXT_LINES)];
}

/** What a screen reader hears for context fill: the number, and what it means. */
export function contextValueText(fill: number | null): string {
  if (fill === null) return "No reading yet";
  const words = contextWords(fill);
  return `${fill}% of the context window${words ? `, ${words.toLowerCase()}` : ""}`;
}

/** Each Idea's fullest context among its running Sessions: what its chip warns about. */
export function contextByIdea(sessions: readonly Session[]): Map<string, number> {
  const byIdea = new Map<string, number>();
  for (const session of sessions) {
    const fill = session.state === "running" ? contextFill(session.context) : null;
    if (fill !== null && fill > (byIdea.get(session.ideaId) ?? -1)) {
      byIdea.set(session.ideaId, fill);
    }
  }
  return byIdea;
}

/** The plan's window that shows: the fuller one, named as it reads ("5h 62%", "Week 80%"). */
export interface ShownWindow {
  name: "5h" | "Week";
  window: UsageWindow;
}

/** The fuller of the plan's windows, or null before any reading. */
export function fullerWindow(plan: PlanUsage): ShownWindow | null {
  const { fiveHour, sevenDay } = plan;
  if (sevenDay && (!fiveHour || sevenDay.usedPercentage > fiveHour.usedPercentage)) {
    return { name: "Week", window: sevenDay };
  }
  return fiveHour ? { name: "5h", window: fiveHour } : null;
}

/** What plan usage at each level asks of the Owner (ticket 168); nothing while it is low. */
export const PLAN_WORDS: Record<MeterLevel, string | null> = {
  neutral: null,
  attention: "Nearing the limit",
  danger: "Limit soon",
};

/** Plan usage's level words at whole-percent `used`, or null below its first line. */
export function planWords(used: number): string | null {
  return PLAN_WORDS[meterLevel(used, PLAN_LINES)];
}

/** A window's name in full, for a screen reader: "5-hour window", "Weekly window". */
const WINDOW_NAMES: Record<ShownWindow["name"], string> = {
  "5h": "5-hour window",
  Week: "Weekly window",
};

/** What a screen reader hears for one of the plan's windows: its use, and what it means. */
export function planValueText({ name, window }: ShownWindow): string {
  const used = Math.round(window.usedPercentage);
  const words = planWords(used);
  return `${WINDOW_NAMES[name]} ${used}% used${words ? `, ${words.toLowerCase()}` : ""}`;
}

/**
 * The plan as it stands at `now` (ticket 168): a window whose reset has passed is gone, as
 * Claude Code drops it, and so is a limit whose reset has passed. The server says the same
 * when it is next asked; this keeps a page that is left open from showing either past its time.
 */
export function planAt(plan: PlanUsage, now: number): PlanUsage {
  const current = (window: UsageWindow | null) =>
    window !== null && window.resetsAt > now ? window : null;
  const limited =
    plan.limited && (plan.limited.until === null || plan.limited.until > now)
      ? plan.limited
      : null;
  return {
    ...plan,
    fiveHour: current(plan.fiveHour),
    sevenDay: current(plan.sevenDay),
    limited,
  };
}

/** When the plan as shown next changes by itself: the soonest reset after `now`, or null. */
export function nextPlanChange(plan: PlanUsage, now: number): number | null {
  const times = [plan.fiveHour?.resetsAt, plan.sevenDay?.resetsAt, plan.limited?.until]
    .filter((at): at is number => typeof at === "number" && at > now)
    .sort((a, b) => a - b);
  return times[0] ?? null;
}

/**
 * Reset times in the design language's own form, whatever the browser's locale, as context
 * fill's token counts are: 24-hour ("14:20") and a short weekday ("Fri").
 */
const CLOCK = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short" });

/** Whether `at` falls on the same day as `now`, in the browser's time zone. */
function sameDay(at: number, now: number): boolean {
  return new Date(at).toDateString() === new Date(now).toDateString();
}

/** A reset as a clock time, with its weekday when that isn't today (design language 4). */
export function clockTime(at: number, now = Date.now()): string {
  const time = CLOCK.format(at);
  return sameDay(at, now) ? time : `${WEEKDAY.format(at)} ${time}`;
}

/** The Limited notice's title: until when, or only that it is, when no reading said. */
export function limitedWords(until: number | null, now = Date.now()): string {
  return until === null ? "Limited" : `Limited until ${clockTime(until, now)}`;
}

/** When a window resets, in words: "Resets at 14:20", or "Resets Fri 14:20" on another day. */
export function resetWords(at: number, now = Date.now()): string {
  return `Resets ${sameDay(at, now) ? "at " : ""}${clockTime(at, now)}`;
}
