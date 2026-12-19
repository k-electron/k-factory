import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import type { ContextReading, PlanUsage, Session } from "../src/shared/api.ts";
import { planAt } from "../src/shared/plan.ts";
import { attentionByIdea } from "../web/src/attention.ts";
import {
  CONTEXT_LINES,
  contextByIdea,
  contextFill,
  contextValueText,
  fullerWindow,
  inkParts,
  limitedWords,
  litTicks,
  METER_TICKS,
  meterLevel,
  nextPlanChange,
  PLAN_LINES,
  planMeaning,
  planStatus,
  planValueText,
  planWords,
  resetWords,
} from "../web/src/meters.ts";
import { offenders, sourceFiles, WEB } from "./sources.ts";

/**
 * Ticket 167: a meter's level comes from the lines it is given, so context fill and plan usage
 * share one Meter. The Owner's lines, Dec 10: context turns amber at 15% and red at 25%, and
 * usage steps up at 75% and again at 90%.
 */
describe("a meter's level", () => {
  test("context fill is neutral below 15%, attention from 15%, danger from 25%", () => {
    expect(meterLevel(0, CONTEXT_LINES)).toBe("neutral");
    expect(meterLevel(14, CONTEXT_LINES)).toBe("neutral");
    expect(meterLevel(15, CONTEXT_LINES)).toBe("attention");
    expect(meterLevel(24, CONTEXT_LINES)).toBe("attention");
    expect(meterLevel(25, CONTEXT_LINES)).toBe("danger");
    expect(meterLevel(100, CONTEXT_LINES)).toBe("danger");
  });

  test("plan usage is neutral below 75%, attention from 75%, danger from 90%", () => {
    expect(meterLevel(74, PLAN_LINES)).toBe("neutral");
    expect(meterLevel(75, PLAN_LINES)).toBe("attention");
    expect(meterLevel(89, PLAN_LINES)).toBe("attention");
    expect(meterLevel(90, PLAN_LINES)).toBe("danger");
  });
});

const reading = (
  tokens: number,
  windowSize: number,
  usedPercentage = 0,
): ContextReading => ({
  tokens,
  windowSize,
  usedPercentage,
  readAt: 0,
});

describe("context fill", () => {
  test("is the tokens' share of the whole window, not Claude Code's auto-compact share", () => {
    // 32,000 tokens of a 200,000-token window, which Claude Code calls 20% of its
    // 160,000-token auto-compact window.
    expect(contextFill(reading(32_000, 200_000, 20))).toBe(16);
    expect(contextFill(reading(150_000, 1_000_000, 41))).toBe(15);
  });

  test("is a whole number", () => {
    expect(contextFill(reading(29_100, 200_000))).toBe(15);
  });

  test("is no number before the first reading", () => {
    expect(contextFill(null)).toBeNull();
  });

  test("says its number and what it means to a screen reader", () => {
    expect(contextValueText(null)).toBe("No reading yet");
    expect(contextValueText(8)).toBe("8% of the context window");
    expect(contextValueText(16)).toBe("16% of the context window, filling up");
    expect(contextValueText(32)).toBe("32% of the context window, start fresh soon");
  });
});

const session = (
  id: string,
  ideaId: string,
  state: Session["state"],
  context: ContextReading | null,
): Session => ({
  id,
  ideaId,
  stageId: "s",
  workspaceId: null,
  launch: { model: "opus", effort: "high", advisor: "off" },
  createdAt: 0,
  state,
  finished: false,
  attention: null,
  turn: null,
  ending: null,
  conversationNotFound: false,
  context,
  carriedOnAfterLimitAt: null,
  carriedOnByItselfAt: null,
  gaveUpCarryingOn: false,
  promptTyped: false,
  ticket: null,
});

test("an Idea's chip takes the fullest of its running Sessions", () => {
  const byIdea = contextByIdea([
    session("a", "one", "running", reading(16_000, 200_000)),
    session("b", "one", "running", reading(48_000, 200_000)),
    session("c", "two", "exited", reading(80_000, 200_000)),
    session("d", "three", "running", null),
  ]);
  expect([...byIdea]).toEqual([["one", 24]]);
});

test("a Workspace Session's context and attention mark no Idea's chip (ticket 199)", () => {
  const setup: Session = {
    ...session("w", "", "running", reading(80_000, 200_000)),
    ideaId: null,
    stageId: null,
    workspaceId: "alpha",
    attention: "waiting",
    turn: null,
  };
  expect([...contextByIdea([setup])]).toEqual([]);
  expect([...attentionByIdea([setup])]).toEqual([]);
});

describe("the plan's fuller window", () => {
  const plan = (fiveHour: number | null, sevenDay: number | null): PlanUsage => ({
    fiveHour: fiveHour === null ? null : { usedPercentage: fiveHour, resetsAt: 1 },
    sevenDay: sevenDay === null ? null : { usedPercentage: sevenDay, resetsAt: 2 },
    readAt: 0,
    limited: null,
  });

  test("shows as 5h or Week, whichever is fuller", () => {
    expect(fullerWindow(plan(62, 40))).toEqual({
      name: "5h",
      window: { usedPercentage: 62, resetsAt: 1 },
    });
    expect(fullerWindow(plan(62, 80))).toEqual({
      name: "Week",
      window: { usedPercentage: 80, resetsAt: 2 },
    });
    expect(fullerWindow(plan(null, 30))?.name).toBe("Week");
  });

  test("is nothing before any reading", () => {
    expect(fullerWindow(plan(null, null))).toBeNull();
  });
});

/**
 * Ticket 168: plan usage on Home, in Workspaces and in Settings. Its words, like context
 * fill's, say what each line means, so colour is never the only carrier.
 */
describe("plan usage's words", () => {
  const shown = (name: "5h" | "Week", usedPercentage: number) => ({
    name,
    window: { usedPercentage, resetsAt: 1 },
  });

  test("say nothing below 75%, then nearing the limit, then limit soon from 90%", () => {
    expect(planWords(74)).toBeNull();
    expect(planWords(75)).toBe("Nearing the limit");
    expect(planWords(89)).toBe("Nearing the limit");
    expect(planWords(90)).toBe("Limit soon");
  });

  test("say the window, its number and what it means to a screen reader", () => {
    expect(planValueText(shown("5h", 62))).toBe("5-hour window 62% used");
    expect(planValueText(shown("Week", 80))).toBe(
      "Weekly window 80% used, nearing the limit",
    );
    expect(planValueText(shown("5h", 95.4))).toBe("5-hour window 95% used, limit soon");
  });
});

describe("the plan as it stands now", () => {
  const plan: PlanUsage = {
    fiveHour: { usedPercentage: 100, resetsAt: 2_000 },
    sevenDay: { usedPercentage: 40, resetsAt: 9_000 },
    readAt: 1_000,
    limited: { until: 2_000 },
  };

  test("keeps every window and the limit before their reset", () => {
    expect(planAt(plan, 1_999)).toEqual(plan);
  });

  test("drops a window and the limit once their reset time passes", () => {
    expect(planAt(plan, 2_000)).toEqual({
      ...plan,
      fiveHour: null,
      limited: null,
    });
  });

  test("stays limited with no reset known", () => {
    expect(planAt({ ...plan, limited: { until: null } }, 5_000).limited).toEqual({
      until: null,
    });
  });

  test("changes next at the soonest reset still to come", () => {
    expect(nextPlanChange(plan, 1_500)).toBe(2_000);
    expect(nextPlanChange(plan, 2_000)).toBe(9_000);
    expect(nextPlanChange(plan, 9_000)).toBeNull();
  });
});

test("a limit says until when, or only that it is limited when no reading said", () => {
  expect(limitedWords(null)).toBe("Limited");
  expect(limitedWords(Date.now() + 3_600_000)).toMatch(/^Limited until \S/);
});

describe("reset times read as 24-hour clock times (design language 4)", () => {
  // Thursday, Dec 10, in the test's own time zone.
  const thursday = new Date(2026, 11, 10, 9, 0).getTime();
  const at = (day: number, hour: number, minute: number) =>
    new Date(2026, 11, day, hour, minute).getTime();

  test("today, as the time alone", () => {
    expect(resetWords(at(10, 14, 20), thursday)).toBe("Resets at 14:20");
    expect(limitedWords(at(10, 14, 20), thursday)).toBe("Limited until 14:20");
  });

  test("on another day, with its weekday", () => {
    expect(resetWords(at(11, 2, 5), thursday)).toBe("Resets Fri 02:05");
    expect(limitedWords(at(14, 0, 30), thursday)).toBe("Limited until Mon 00:30");
  });
});

/**
 * Ticket 839: Home's plan tile says what its number means now, from the pace so far in the one
 * reading: when a window runs out before it resets, or that it lasts, or only when it resets
 * while it is too early to judge or the plan is Limited. Fri 18 Dec 2026, local time.
 */
describe("what the plan means at the pace so far", () => {
  const at = (hour: number, minute: number, day = 18) =>
    new Date(2026, 11, day, hour, minute).getTime();
  const reading = (
    fiveHour: number | null,
    readAt: number,
    sevenDay: { used: number; resetsAt: number } | null = null,
  ): PlanUsage => ({
    fiveHour:
      fiveHour === null ? null : { usedPercentage: fiveHour, resetsAt: at(14, 20) },
    sevenDay: sevenDay && { usedPercentage: sevenDay.used, resetsAt: sevenDay.resetsAt },
    readAt,
    limited: null,
  });

  test("says nothing with no window to show", () => {
    expect(planMeaning(reading(null, at(11, 20)), at(11, 21))).toBeNull();
  });

  test("says only when it resets while too early to judge, or while Limited", () => {
    // Twenty minutes into a five-hour window, under a tenth of it.
    expect(planMeaning(reading(10, at(9, 40)), at(9, 41))).toBe("Resets at 14:20");
    expect(
      planMeaning(
        { ...reading(100, at(12, 0)), limited: { until: at(14, 20) } },
        at(12, 1),
      ),
    ).toBe("Resets at 14:20");
  });

  test("says when a window reaches its limit before it resets", () => {
    // 60% two hours in: 100% at 12:40, before the 14:20 reset.
    expect(planMeaning(reading(60, at(11, 20)), at(11, 21))).toBe(
      "5h limit by 12:40 at this pace",
    );
    // Once that time has passed with no newer reading, only the reset is sure.
    expect(planMeaning(reading(60, at(11, 20)), at(13, 0))).toBe("Resets at 14:20");
  });

  test("names the window that reaches its limit first, even when it isn't the one shown", () => {
    // The 5h window shows (85%) but lasts; the week, begun Mon 10:00, is 80% used by Fri 13:50.
    const week = { used: 80, resetsAt: at(10, 0, 21) };
    expect(planMeaning(reading(85, at(13, 50), week), at(13, 51))).toBe(
      "Week limit by Sat 14:47 at this pace",
    );
  });

  test("says it lasts until the shown window resets on a slow pace", () => {
    expect(planMeaning(reading(30, at(11, 20)), at(11, 21))).toBe(
      "Lasts until it resets at 14:20",
    );
    const week = { used: 50, resetsAt: at(10, 0, 21) };
    expect(planMeaning(reading(null, at(11, 20), week), at(11, 21))).toBe(
      "Lasts until it resets Mon 10:00",
    );
  });
});

describe("one bar: the Meter (issue 831)", () => {
  test("shadcn's Progress is gone and nothing imports it", () => {
    expect(existsSync(join(WEB, "components/ui/progress.tsx"))).toBe(false);
    expect(offenders(/ui\/progress["']/, sourceFiles(WEB, /\.tsx?$/))).toEqual([]);
  });

  test("the Idea sheet's Tickets and Children are not called Progress in the code", () => {
    expect(existsSync(join(WEB, "components/Progress.tsx"))).toBe(false);
  });
});

/**
 * Ticket 838: inline in a row, a meter draws as ticks. The count comes from the slot the bar had
 * there, 40 px, at one tick per 6 px (a 3 px tick and a 3 px gap): seven. A tick lights once its
 * share has begun, so any reading shows and an empty row means no reading; the number beside
 * the ticks stays exact.
 */
describe("a tick meter (ticket 838)", () => {
  test("has seven ticks: the bar's 40 px slot at one per 6 px", () => {
    expect(METER_TICKS).toBe(7);
  });

  test("lights a tick once its share has begun, none before a reading", () => {
    expect(litTicks(null)).toBe(0);
    expect(litTicks(0)).toBe(0);
    expect(litTicks(1)).toBe(1);
    expect(litTicks(14)).toBe(1);
    expect(litTicks(16)).toBe(2);
    expect(litTicks(25)).toBe(2);
    expect(litTicks(50)).toBe(4);
    expect(litTicks(100)).toBe(7);
    expect(litTicks(120)).toBe(7);
  });
});

/**
 * Ticket 851: the plan tile's number has a status word under it, from the levels its Meter's
 * lines already set, and "Limited" while it is.
 */
describe("the plan tile's status word", () => {
  test("says there is room under the first line, then the level's words", () => {
    expect(planStatus(74, false)).toBe("Room left");
    expect(planStatus(75, false)).toBe("Nearing the limit");
    expect(planStatus(90, false)).toBe("Limit soon");
  });

  test("says Limited while it is, whatever the reading", () => {
    expect(planStatus(40, true)).toBe("Limited");
  });
});

/**
 * Ticket 851: in a change or meaning line only the number or time is in ink. A line splits into
 * its words and its figures; a window's name, such as 5h, is a name and stays with the words.
 */
describe("the figures in a line", () => {
  const inked = (words: string) =>
    inkParts(words)
      .filter(({ ink }) => ink)
      .map(({ text }) => text);

  test("finds a time, with its day on another day", () => {
    expect(inked("5h limit by 16:40 at this pace")).toEqual(["16:40"]);
    expect(inked("Week limit by Sat 14:47 at this pace")).toEqual(["Sat 14:47"]);
    expect(inked("Resets at 14:20")).toEqual(["14:20"]);
  });

  test("finds each count", () => {
    expect(inked("Your turn on 12")).toEqual(["12"]);
    expect(inked("Since you last looked: 2 Moves, 1 Idea Done")).toEqual(["2", "1"]);
  });

  test("keeps every word, in order", () => {
    const line = "Week limit by Sat 14:47 at this pace";
    expect(
      inkParts(line)
        .map(({ text }) => text)
        .join(""),
    ).toBe(line);
    expect(inked("Nothing at work")).toEqual([]);
  });
});
