import { describe, expect, test } from "vitest";
import type { ContextReading, PlanUsage, Session } from "../src/shared/api.ts";
import {
  CONTEXT_LINES,
  contextByIdea,
  contextFill,
  contextValueText,
  fullerWindow,
  meterLevel,
  PLAN_LINES,
} from "../web/src/meters.ts";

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
  launch: { model: "opus", effort: "high", advisor: "off" },
  createdAt: 0,
  state,
  finished: false,
  attention: null,
  ending: null,
  conversationNotFound: false,
  context,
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
