/**
 * Ticket 576: the roadmap dashboard's generator, run from the repo. Same inputs give the same
 * document; the one order, blockers before what they block, and the handoff phases come out as
 * the cloud scripts had them.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { orderOf, writeRoadmap } from "../scripts/roadmap/generate.ts";
import {
  assemble,
  build,
  contentOf,
  type Inputs,
  queueOrder,
  type RawIssue,
  type RawPull,
  statuses,
} from "../scripts/roadmap/model.ts";
import {
  bodyBlockers,
  bodyParent,
  canonicalJson,
  itemType,
  plain,
  prIssueRefs,
  summary,
} from "../scripts/roadmap/text.ts";

const NOW = Date.parse("2026-12-14T05:00:00Z");

function issue(
  n: number,
  extra: Partial<RawIssue> & { labels?: string[] } = {},
): RawIssue {
  return {
    number: n,
    title: `Item ${n}`,
    html_url: `https://github.com/k-electron/k-factory/issues/${n}`,
    state: "open",
    state_reason: null,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-02T00:00:00Z",
    closed_at: null,
    body: "",
    milestone: null,
    ...extra,
    labels: extra.labels ?? ["track:infra", "wave:1"],
  };
}

function pull(n: number, extra: Partial<RawPull> = {}): RawPull {
  return {
    number: n,
    title: `PR ${n}`,
    body: "",
    state: "open",
    draft: false,
    merged_at: null,
    created_at: "2026-12-10T00:00:00Z",
    updated_at: "2026-12-10T00:00:00Z",
    closed_at: null,
    branch: `branch-${n}`,
    sha: "abc1234def",
    user: "someone",
    ci: "green",
    ...extra,
  };
}

function inputs(extra: Partial<Inputs> = {}): Inputs {
  return {
    issues: [],
    prs: [],
    subs: new Map(),
    blocks: new Map(),
    ci: { main: "green", mainSha: "abc1234" },
    source: "rest",
    order: null,
    builders: [],
    history: new Map(),
    ...extra,
  };
}

type Doc = {
  single: { line: number[]; unranked: number[]; problems: unknown[]; source: string };
  handoff: {
    goal: number | null;
    conflicts: unknown[];
    pre: { total: number; open: number[] };
  };
  items: Record<
    string,
    { phase: string | null; phaseFrom: string | null; status: string }
  >;
  tracks: { id: string; queue: number[] }[];
};
const doc = (i: Inputs, now = NOW) => assemble(i, now) as unknown as Doc;

describe("the same inputs give the same document", () => {
  const world = () =>
    inputs({
      issues: [issue(1), issue(2, { body: "## Blocked by\n\n#1\n" }), issue(3)],
      prs: [pull(10, { body: "Closes #3" })],
      order: [3, 1, 2],
    });

  test("assembled twice, the text and its hash are the same", () => {
    expect(contentOf(assemble(world(), NOW))).toEqual(contentOf(assemble(world(), NOW)));
  });

  test("the clock alone doesn't change the hash", () => {
    const later = NOW + 3 * 3600_000;
    expect(contentOf(assemble(world(), later)).hash).toBe(
      contentOf(assemble(world(), NOW)).hash,
    );
  });

  test("a change on GitHub changes the hash", () => {
    const changed = world();
    changed.issues[0] = issue(1, { title: "Renamed" });
    expect(contentOf(assemble(changed, NOW)).hash).not.toBe(
      contentOf(assemble(world(), NOW)).hash,
    );
  });

  test("keys are sorted as text, numbers too, so the JSON never depends on build order", () => {
    expect(canonicalJson({ b: 1, a: { 10: "x", 9: "y" }, c: [undefined, null] })).toBe(
      '{"a":{"10":"x","9":"y"},"b":1,"c":[null,null]}',
    );
  });

  test("roadmap.json is rewritten only when its content changed; checked.json every time", () => {
    const dir = mkdtempSync(join(tmpdir(), "kf-roadmap-"));
    try {
      const first = writeRoadmap(dir, assemble(world(), NOW), NOW);
      const again = writeRoadmap(dir, assemble(world(), NOW), NOW + 60_000);
      expect(first.changed).toBe(true);
      expect(again).toMatchObject({ changed: false, hash: first.hash });
      const written = JSON.parse(readFileSync(join(dir, "roadmap.json"), "utf8"));
      expect(written).toMatchObject({
        contentHash: first.hash,
        changedAt: "2026-12-14T05:00:00Z",
      });
      expect(JSON.parse(readFileSync(join(dir, "checked.json"), "utf8"))).toEqual({
        checkedAt: "2026-12-14T05:01:00Z",
        contentHash: first.hash,
        source: "rest",
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("sequencing", () => {
  test("without an order, blockers come before what they block, then by wave and number", () => {
    const i = inputs({
      issues: [
        issue(1, { body: "## Blocked by\n\n#3\n" }),
        issue(2, { labels: ["track:infra", "wave:2"] }),
        issue(3),
      ],
    });
    const { by, prBy } = build(i);
    statuses(by, prBy, []);
    expect(queueOrder([...by.values()], by)).toEqual([3, 1, 2]);
    expect(doc(i).single).toMatchObject({
      source: "derived",
      line: [3, 1, 2],
      unranked: [],
    });
  });

  test("a cycle of blockers still orders every item, the earliest first", () => {
    const i = inputs({
      issues: [issue(1, { body: "Blocked by #2" }), issue(2, { body: "Blocked by #1" })],
    });
    const { by, prBy } = build(i);
    statuses(by, prBy, []);
    expect(queueOrder([...by.values()], by)).toEqual([1, 2]);
  });

  test("order.txt rules: its lines first, open items it leaves out after, in the derived order", () => {
    const order = orderOf(
      "# a heading\n#3  001  ticket  pre-handoff  Three\n\n#1  002  ticket\nnot a line\n#9\n#3 again\n",
    );
    expect(order).toEqual([3, 1, 9, 3]);
    const result = doc(inputs({ issues: [issue(1), issue(2), issue(3)], order }));
    expect(result.single.source).toBe("file");
    expect(result.single.line).toEqual([3, 1]);
    expect(result.single.unranked).toEqual([2]);
    expect(result.single.problems).toEqual([
      { kind: "missing", n: 9 },
      { kind: "twice", n: 3 },
    ]);
  });

  test("an item placed before an open issue it waits on is an order problem", () => {
    const result = doc(
      inputs({
        issues: [issue(1, { body: "## Blocked by\n\n#2\n" }), issue(2)],
        order: [1, 2],
      }),
    );
    expect(result.single.problems).toEqual([{ kind: "early", n: 1, on: 2 }]);
  });

  test("the workstreams' queues follow the one order", () => {
    const result = doc(
      inputs({ issues: [issue(1), issue(2), issue(3)], order: [2, 3, 1] }),
    );
    expect(result.tracks).toEqual([
      expect.objectContaining({ id: "infra", queue: [2, 3, 1] }),
    ]);
  });

  test("native blocked-by links win over the body's", () => {
    const i = inputs({
      issues: [issue(1, { body: "## Blocked by\n\n#3\n" }), issue(2), issue(3)],
      blocks: new Map([[1, [2]]]),
    });
    const { by } = build(i);
    expect(by.get(1)?.blockedBy).toEqual([2]);
    expect(by.get(2)?.blocking).toEqual([1]);
  });
});

describe("handoff phases", () => {
  const phases = (i: Inputs) =>
    Object.fromEntries(
      Object.entries(doc(i).items).map(([n, item]) => [n, [item.phase, item.phaseFrom]]),
    );

  test("from the label, a Handoff milestone, and the nearest parent", () => {
    const i = inputs({
      issues: [
        issue(1, { labels: ["phase:post-handoff", "track:infra"] }),
        issue(2, { body: "## Parent\n\n#1\n" }),
        issue(3, { milestone: { title: "After handoff" } }),
        issue(4, { milestone: { title: "Handoff" } }),
        issue(5, { labels: ["phase:pre-handoff", "track:infra"] }),
        issue(6),
      ],
    });
    expect(phases(i)).toEqual({
      "1": ["post", "label"],
      "2": ["post", "parent"],
      "3": ["post", "milestone"],
      "4": ["pre", "milestone"],
      "5": ["pre", "label"],
      "6": [null, null],
    });
  });

  test("whatever the goal waits on, all the way down, comes before the handoff", () => {
    const i = inputs({
      issues: [
        issue(1, {
          labels: ["goal:handoff", "track:infra"],
          body: "## Blocked by\n\n#2\n",
        }),
        issue(2, { body: "## Blocked by\n\n#3\n" }),
        issue(3),
        issue(4, { body: "## Parent\n\n#1\n" }),
        issue(5),
      ],
    });
    expect(phases(i)).toEqual({
      "1": ["goal", "label"],
      "2": ["pre", "goal"],
      "3": ["pre", "goal"],
      "4": ["pre", "goal"],
      "5": [null, null],
    });
    const result = doc(i);
    expect(result.handoff.goal).toBe(1);
    expect(result.handoff.pre.total).toBe(3);
  });

  test("an item before the handoff that waits on one planned after it is a conflict", () => {
    const i = inputs({
      issues: [
        issue(1, {
          labels: ["phase:pre-handoff", "track:infra"],
          body: "## Blocked by\n\n#2\n",
        }),
        issue(2, { labels: ["phase:post-handoff", "track:infra"] }),
      ],
    });
    expect(doc(i).handoff.conflicts).toEqual([{ n: 1, on: 2 }]);
  });
});

describe("reading an issue", () => {
  test("its summary comes from its first known section, cut at a sentence", () => {
    expect(
      summary(
        "## Why\n\nBecause the cloud boxes stop and the page goes stale with them.\n",
      ),
    ).toBe("Because the cloud boxes stop and the page goes stale with them.");
    const long = `${"A sentence that runs on for a while. ".repeat(10)}`;
    expect(plain(long).length).toBeLessThanOrEqual(240);
    expect(plain(long).endsWith(".")).toBe(true);
    expect(plain("Short.")).toBe("");
  });

  test("its parent and blockers are read from the body", () => {
    expect(bodyParent("## Parent\n\n#526\n\n## Why\n#12")).toBe(526);
    expect(bodyParent("Part of #75")).toBe(75);
    expect(bodyBlockers("## Blocked by\n\n- #3\n- #1\n\nBlocked by #7 and #5")).toEqual([
      1, 3, 5, 7,
    ]);
  });

  test("its kind of work: the type label first, then the title, then a guess", () => {
    expect(itemType("Spec: anything", ["type:ticket"])).toEqual(["ticket", "label"]);
    expect(itemType("Grill: a question", [])).toEqual(["grill", "title"]);
    expect(itemType("Flaky in WebKit", [])).toEqual(["flake", "derived"]);
    expect(itemType("Something", [])).toEqual(["ticket", "derived"]);
  });

  test("a pull request's issues: closing words, its title and its branch", () => {
    expect(
      prIssueRefs({
        title: "Fix it (#12)",
        body: "Closes #3, fixes #4",
        branch: "ticket-576-x",
      }),
    ).toEqual([3, 4, 12, 576]);
  });
});
