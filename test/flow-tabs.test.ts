import { expect, test } from "vitest";
import { type FlowTabLine, flowTabs, hasWork } from "../web/src/flowTabs.ts";

/**
 * Ticket 499 (#258): a phone's board gives a tab only to the Flows with work and the one shown,
 * in the board's order, fitting the width; every other Flow goes under More.
 */

const line = (
  key: string,
  active = 0,
  needs?: { waiting: number; bell: number },
): FlowTabLine => ({ key, active, needs });

const MATT = [
  line("grill", 2),
  line("small"),
  line("wayfinder", 1),
  line("triage"),
  line("diagnose"),
  line("prototype"),
  line("research"),
  line("decide", 1),
];
const widths = (each: number) => new Map(MATT.map(({ key }) => [key, each]));

test("a Flow has work while an Idea on it isn't Done or a Session on it needs the Owner", () => {
  expect(hasWork(line("grill", 1))).toBe(true);
  expect(hasWork(line("grill", 0, { waiting: 0, bell: 1 }))).toBe(true);
  expect(hasWork(line("grill", 0, { waiting: 0, bell: 0 }))).toBe(false);
  expect(hasWork(line("grill"))).toBe(false);
});

test("only the Flows with work have tabs, in the board's order; the rest go under More", () => {
  expect(
    flowTabs({
      lines: MATT,
      shown: "grill",
      widths: widths(80),
      room: 412,
      moreWidth: 80,
    }),
  ).toEqual({
    tabs: ["grill", "wayfinder", "decide"],
    more: ["small", "triage", "diagnose", "prototype", "research"],
    moreNeeds: { waiting: 0, bell: 0 },
  });
});

test("the Flow shown keeps its tab, in its place, though it holds nothing", () => {
  expect(
    flowTabs({
      lines: MATT,
      shown: "triage",
      widths: widths(80),
      room: 412,
      moreWidth: 80,
    }).tabs,
  ).toEqual(["grill", "wayfinder", "triage", "decide"]);
});

test("with every Flow holding work and room for all, there is no More", () => {
  const busy = MATT.slice(0, 3).map(({ key }) => line(key, 1));
  expect(
    flowTabs({
      lines: busy,
      shown: "grill",
      widths: widths(80),
      room: 412,
      moreWidth: 80,
    }),
  ).toEqual({
    tabs: ["grill", "small", "wayfinder"],
    more: [],
    moreNeeds: { waiting: 0, bell: 0 },
  });
});

test("short of room, the shown Flow, then Waiting, then a Bell, then the busiest keep a tab", () => {
  const lines = [
    line("grill", 5),
    line("small", 1),
    line("wayfinder", 2, { waiting: 0, bell: 1 }),
    line("triage", 1),
    line("diagnose", 1, { waiting: 1, bell: 0 }),
    line("decide", 3),
  ];
  const fit = flowTabs({
    lines,
    shown: "triage",
    widths: new Map(lines.map(({ key }) => [key, 100])),
    room: 412,
    moreWidth: 80,
  });
  // Room for three beside More: the shown one, the Waiting one, the Bell.
  expect(fit.tabs).toEqual(["wayfinder", "triage", "diagnose"]);
  expect(fit.more).toEqual(["grill", "small", "decide"]);
});

test("twelve Flows with four holding work don't overflow the room", () => {
  const twelve = Array.from({ length: 12 }, (_, index) =>
    line(`flow${index}`, index % 3 === 0 ? 1 : 0),
  );
  const fit = flowTabs({
    lines: twelve,
    shown: "flow0",
    widths: new Map(twelve.map(({ key }) => [key, 75])),
    room: 412,
    moreWidth: 80,
  });
  expect(fit.tabs).toEqual(["flow0", "flow3", "flow6", "flow9"]);
  expect(fit.tabs.length * 75 + 80).toBeLessThanOrEqual(412);
  expect(fit.more).toHaveLength(8);
});

test("a tab not measured yet counts as fitting, so it can be drawn and measured", () => {
  const fit = flowTabs({
    lines: MATT,
    shown: "grill",
    widths: new Map([["grill", 80]]),
    room: 412,
    moreWidth: 80,
  });
  expect(fit.tabs).toEqual(["grill", "wayfinder", "decide"]);
});

test("the shown Flow keeps its tab even when it alone is wider than the room", () => {
  expect(
    flowTabs({
      lines: MATT,
      shown: "grill",
      widths: widths(500),
      room: 412,
      moreWidth: 80,
    }).tabs,
  ).toEqual(["grill"]);
});

test("More says what needs the Owner under it, so a Bell is never hidden in a closed menu (issue 535)", () => {
  const lines = [
    line("grill", 3, { waiting: 1, bell: 0 }),
    line("small"),
    line("wayfinder", 2, { waiting: 0, bell: 1 }),
    line("decide", 1, { waiting: 0, bell: 2 }),
  ];
  // A 390 px row: the shown Flow alone fits beside More.
  const fit = flowTabs({
    lines,
    shown: "grill",
    widths: new Map(lines.map(({ key }) => [key, 170])),
    room: 366,
    moreWidth: 48,
  });
  expect(fit.tabs).toEqual(["grill"]);
  expect(fit.moreNeeds).toEqual({ waiting: 0, bell: 3 });
  // With room for all, nothing under More needs the Owner.
  const roomy = flowTabs({
    lines,
    shown: "grill",
    widths: widths(10),
    room: 999,
    moreWidth: 48,
  });
  expect(roomy.moreNeeds).toEqual({ waiting: 0, bell: 0 });
});
