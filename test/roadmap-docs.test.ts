/**
 * The roadmap can be run from the repo (ticket 530): the labels doc names every label the order
 * uses, and AGENTS.md points to it and to the builders guide, which says how the order is kept.
 */
import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { renumbered, roadmapFrom } from "../scripts/roadmap-lib.ts";
import { IDEA_LABEL } from "../src/server/github.ts";
import { STAGE_PREFIX } from "../src/server/stage-label.ts";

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

test("the labels doc names the labels k-factory writes on an Idea's Issue", () => {
  for (const written of [IDEA_LABEL.name, `${STAGE_PREFIX}<slug>`])
    expect(labels()).toContain(`\`${written}\``);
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

/**
 * The order is edited in one place (issue 753): `ROADMAP.md`'s tables and the order's ranks are
 * drawn from `docs/roadmap/order.txt` by `pnpm roadmap`, so both files are as it leaves them.
 */
test("the order's ranks and ROADMAP.md's tables are as `pnpm roadmap` draws them", () => {
  const order = read("docs/roadmap/order.txt");
  expect(renumbered(order), "run pnpm roadmap").toBe(order);
  expect(roadmapFrom(order, read("ROADMAP.md")), "run pnpm roadmap").toBe(
    read("ROADMAP.md"),
  );
});

test("moving a line in the order moves its item in ROADMAP.md's table, ranked again", () => {
  const order = [
    "# --- Now ---",
    "#7  001  ticket  now  First",
    "#8  002  flake  now  Second",
    "#9  003  chore  next  Third",
  ].join("\n");
  const moved = renumbered(order.replace(/(#7.*)\n(#8.*)/, "$2\n$1"));
  expect(moved).toContain("#8  001  flake  now  Second\n#7  002  ticket  now  First");
  const roadmap = [
    "## Now",
    "",
    "| Rank | x |",
    "| -: | - |",
    "",
    "## Next",
    "",
    "| Rank |",
  ].join("\n");
  expect(roadmapFrom(moved, roadmap)).toBe(
    [
      "## Now",
      "",
      "| Rank | Issue | Type   | Phase | Title  |",
      "| ---: | ----- | ------ | ----- | ------ |",
      "|    1 | #8    | flake  | now   | Second |",
      "|    2 | #7    | ticket | now   | First  |",
      "",
      "## Next",
      "",
      "| Rank | Issue | Type  | Phase | Title |",
      "| ---: | ----- | ----- | ----- | ----- |",
      "|    3 | #9    | chore | next  | Third |",
    ].join("\n"),
  );
});
