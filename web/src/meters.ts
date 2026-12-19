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

/**
 * A tick meter's ticks (ticket 838): the bar's 40 px slot in a row, at one per 6 px (a 3 px tick
 * and a 3 px gap), so a row is no wider for them.
 */
export const METER_TICKS = 7;

/** How many ticks `value` lights: each once its share has begun, none before a reading. */
export const litTicks = (value: number | null): number =>
  Math.min(METER_TICKS, Math.max(0, Math.ceil(((value ?? 0) * METER_TICKS) / 100)));

/** How a whole-number `percent` stands against `lines`. */
export function meterLevel(percent: number, lines: MeterLines): MeterLevel {
  if (percent >= lines.danger) return "danger";
  if (percent >= lines.attention) return "attention";
  return "neutral";
}

/** What context fill at each level asks of the Owner; nothing while it is low. */
const CONTEXT_WORDS: Record<MeterLevel, string | null> = {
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

/**
 * Each Idea's fullest context among its running Sessions: what its chip warns about. A
 * Workspace Session has no chip (ADR 0031).
 */
export function contextByIdea(sessions: readonly Session[]): Map<string, number> {
  const byIdea = new Map<string, number>();
  for (const { ideaId, state, context } of sessions) {
    if (ideaId === null) continue;
    const fill = state === "running" ? contextFill(context) : null;
    if (fill !== null && fill > (byIdea.get(ideaId) ?? -1)) {
      byIdea.set(ideaId, fill);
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
const PLAN_WORDS: Record<MeterLevel, string | null> = {
  neutral: null,
  attention: "Nearing the limit",
  danger: "Limit soon",
};

/** Plan usage's level words at whole-percent `used`, or null below its first line. */
export function planWords(used: number): string | null {
  return PLAN_WORDS[meterLevel(used, PLAN_LINES)];
}

/** The plan tile's status word (ticket 851): its level's words, "Room left" below the first. */
export function planStatus(used: number, limited: boolean): string {
  return limited ? "Limited" : (planWords(used) ?? "Room left");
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

/** A clock time, with its day when it is another (`clockTime`), or a count standing alone. */
const FIGURE = /(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) )?\d\d:\d\d|(?<![\w:])\d+(?![\w:])/g;

/**
 * A change or meaning line in its parts (ticket 851, design language 1.8): each number or time
 * is `ink`, the words around it not. A window's name, such as 5h, is a name and stays words.
 */
export function inkParts(line: string): { text: string; ink: boolean }[] {
  const parts: { text: string; ink: boolean }[] = [];
  let at = 0;
  for (const { 0: text, index } of line.matchAll(FIGURE)) {
    if (index > at) parts.push({ text: line.slice(at, index), ink: false });
    parts.push({ text, ink: true });
    at = index + text.length;
  }
  if (at < line.length) parts.push({ text: line.slice(at), ink: false });
  return parts;
}

/** Whether `at` falls on the same day as `now`, in the browser's time zone. */
function sameDay(at: number, now: number): boolean {
  return new Date(at).toDateString() === new Date(now).toDateString();
}

/** A reset as a clock time, with its weekday when that isn't today (design language 4). */
function clockTime(at: number, now = Date.now()): string {
  const time = CLOCK.format(at);
  return sameDay(at, now) ? time : `${WEEKDAY.format(at)} ${time}`;
}

/** The Limited notice's title: until when, or only that it is, when no reading said. */
export function limitedWords(until: number | null, now = Date.now()): string {
  return until === null ? "Limited" : `Limited until ${clockTime(until, now)}`;
}

/** When: "at 14:20", or "Fri 14:20" on another day. */
const when = (at: number, now: number) =>
  `${sameDay(at, now) ? "at " : ""}${clockTime(at, now)}`;

/** When a window resets, in words: "Resets at 14:20", or "Resets Fri 14:20" on another day. */
export function resetWords(at: number, now = Date.now()): string {
  return `Resets ${when(at, now)}`;
}

const HOUR = 3_600_000;

/**
 * What the plan means at the pace so far in its one reading (ticket 839): the window that reaches
 * its limit first, before it resets, or that the shown one lasts; only its reset while Limited,
 * too early in it to judge, or past that limit's time. Null with no window to show.
 */
export function planMeaning(plan: PlanUsage, now = Date.now()): string | null {
  const shown = fullerWindow(plan);
  if (!shown) return null;
  const at = shown.window.resetsAt;
  const reset = resetWords(at, now);
  const { readAt } = plan;
  if (plan.limited || readAt === null) return reset;
  let judged = false;
  let first: { name: string; full: number } | null = null;
  for (const [name, window, span] of [
    ["5h", plan.fiveHour, 5 * HOUR],
    ["Week", plan.sevenDay, 168 * HOUR],
  ] as const) {
    if (!window) continue;
    const start = window.resetsAt - span;
    if (readAt - start < span / 10) continue;
    judged ||= name === shown.name;
    // When it reaches 100% at this pace; never, at 0%.
    const full = start + ((readAt - start) * 100) / window.usedPercentage;
    if (full < window.resetsAt && (!first || full < first.full)) first = { name, full };
  }
  if (first && first.full > now)
    return `${first.name} limit by ${clockTime(first.full, now)} at this pace`;
  return judged && !first ? `Lasts until it resets ${when(at, now)}` : reset;
}
