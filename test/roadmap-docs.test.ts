/**
 * The roadmap can be run from the repo (ticket 530): the labels doc names every label the order
 * uses, and AGENTS.md points to it and to the builders guide, which says how the order is kept.
 */
import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");
const labels = () => read("docs/agents/triage-labels.md");

/** The order's lines: `#<issue>  <rank>  <type>  <phase>  <title>`. */
const items = () =>
  read("docs/roadmap/order.txt")
    .split("\n")
    .filter((line) => /^#\d+/.test(line))
    .map((line) => line.split(/\s+/));

test("the labels doc names every type the roadmap order uses", () => {
  const types = [...new Set(items().map((item) => item[2] ?? ""))];
  expect(types.length).toBeGreaterThan(0);
  expect(types.filter((type) => !labels().includes(`\`type:${type}\``))).toEqual([]);
});

test("the labels doc names every phase the roadmap order uses", () => {
  const label = (phase: string) => (phase === "parked" ? "parked" : `phase:${phase}`);
  const phases = [...new Set(items().map((item) => label(item[3] ?? "")))];
  expect(phases.filter((phase) => !labels().includes(`\`${phase}\``))).toEqual([]);
  for (const kind of ["track:", "wave:", "size:"])
    expect(labels()).toContain(`\`${kind}`);
});

/**
 * The plan is plain (the Owner, Dec 14): the order runs now, next, later and parked, and neither
 * it nor the guides that keep it plan around a handoff.
 */
test("the order's phases are now, next, later and parked, and nothing plans a handoff", () => {
  const phases = [...new Set(items().map((item) => item[3] ?? ""))];
  expect(
    phases.filter((phase) => !["now", "next", "later", "parked"].includes(phase)),
  ).toEqual([]);
  for (const file of [
    "docs/roadmap/order.txt",
    "ROADMAP.md",
    "AGENTS.md",
    "docs/agents/builders.md",
    "docs/agents/triage-labels.md",
  ])
    expect(read(file), file).not.toMatch(/handoff/i);
});

test("AGENTS.md points to the labels doc and the builders guide, which keeps the order", () => {
  const agents = read("AGENTS.md");
  expect(agents).toContain("docs/agents/triage-labels.md");
  expect(agents).toContain("docs/agents/builders.md");
  expect(existsSync("docs/agents/builders.md")).toBe(true);
  const guide = existsSync("docs/agents/builders.md")
    ? read("docs/agents/builders.md")
    : "";
  for (const needed of [
    "docs/roadmap/order.txt",
    "ROADMAP.md",
    "## Parent",
    "## Blocked by",
  ])
    expect(guide).toContain(needed);
});
