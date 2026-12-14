/**
 * The roadmap dashboard's model (ticket 576): from GitHub's issues, sub-issues, blocked-by links,
 * pull requests and CI, the order in `docs/roadmap/order.txt` and the builders' state, the one
 * `roadmap.json` the page reads. Deterministic: the same inputs and the same `now` always give the
 * same document, and its content hash changes only with its content. No LLM anywhere.
 *
 * A port of the cloud build boxes' `roadmap.py`, unchanged in behaviour.
 */
import { createHash } from "node:crypto";
import {
  bodyBlockers,
  bodyParent,
  canonicalJson,
  iso,
  itemType,
  PARENT_TYPES,
  plural,
  prIssueRefs,
  sortBy,
  stamp,
  summary,
} from "./text.ts";

export const REPO = "k-electron/k-factory";
export const REPO_URL = `https://github.com/${REPO}`;
export const ORDER_FILE = "docs/roadmap/order.txt";

/** An issue as GitHub's REST API lists it, with only what the model reads. */
export interface RawIssue {
  number: number;
  title: string;
  html_url: string;
  state: string;
  state_reason?: string | null;
  labels: (string | { name: string })[];
  created_at: string;
  updated_at: string;
  closed_at?: string | null;
  body?: string | null;
  sub_issues_summary?: { total?: number } | null;
  milestone?: { title?: string } | null;
  pull_request?: unknown;
}

/** A pull request, with its head branch and, while open, its CI. */
export interface RawPull {
  number: number;
  title: string;
  body: string;
  state: string;
  draft: boolean;
  merged_at: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  branch: string | null;
  sha: string;
  user: string | null;
  ci: CiState | null;
}

export type CiState = "red" | "running" | "green" | "none";

/** One builder Session's work, as the Builders view shows it. */
export interface Agent {
  agent?: string;
  box?: string;
  stage?: string;
  issue?: number | string;
  updated?: string;
  [key: string]: unknown;
}

/** One build box (the Mac, a cloud box) and its agents. */
export interface Box {
  box: string;
  agents: Agent[];
  [key: string]: unknown;
}

/** A line of an agent's report log, kept as the issue's history. */
export interface HistoryEntry {
  issue?: number | string;
  at?: string;
  [key: string]: unknown;
}

/** Everything the model reads; `fetch` and the builders' files fill it. */
export interface Inputs {
  issues: RawIssue[];
  prs: RawPull[];
  /** Each issue's native sub-issues, in the issues' order. */
  subs: Map<number, number[]>;
  /** Each issue's native blocked-by links. */
  blocks: Map<number, number[]>;
  ci: { main: CiState | null; mainSha: string | null };
  source: string;
  /** The issue numbers in `docs/roadmap/order.txt`, first first; null when it couldn't be read. */
  order: number[] | null;
  builders: Box[];
  history: Map<number, HistoryEntry[]>;
}

export interface Item {
  n: number;
  title: string;
  url: string;
  state: string;
  reason: string | null;
  type: string;
  typeFrom: string;
  track: string | null;
  wave: number | null;
  size: string | null;
  labels: string[];
  created: string | null;
  closed: string | null;
  updated: string | null;
  summary: string;
  parent: number | null;
  children: number[];
  blockedBy: number[];
  blocking: number[];
  prs: number[];
  milestone: string | null;
  openBlockers: number[];
  agents: { box: string; agent: unknown; stage: string }[];
  status: string;
  statusText: string;
  unblocksOpen?: number[];
  phase?: string | null;
  phaseFrom?: string | null;
  now?: string;
  progress?: { done: number; total: number };
  lineage?: number[];
  history?: HistoryEntry[];
}

interface Building extends Item {
  bodyParent: number | null;
  bodyBlockers: number[];
}

export interface Pull {
  n: number;
  title: string;
  url: string;
  state: string;
  ci: CiState | null;
  branch: string | null;
  issues: number[];
  created: string | null;
  merged: string | null;
  updated: string | null;
  closed: string | null;
  bot: boolean;
}

export interface Lanes {
  now: number[];
  next: number[];
  later: number[];
}

export interface Track {
  id: string;
  total: number;
  done: number;
  counts: Record<string, number>;
  queue: number[];
  parents: number[];
  summary: string;
  wave: number | null;
  lanes?: Lanes;
}

export const STATUS_ORDER = [
  "in-progress",
  "pr-red",
  "pr-open",
  "waiting-owner",
  "needs-triage",
  "ready",
  "blocked",
  "done",
  "dropped",
] as const;

const MOVING = new Set(["in-progress", "pr-red", "pr-open"]);

const NOW_TEXT: Readonly<Record<string, string>> = {
  implement: "Building",
  review: "In review",
  pr: "PR open",
  ci: "In CI",
  "fix-ci": "Fixing CI",
  merge: "Merging",
  grill: "Grilling",
  spec: "Writing spec",
  tickets: "Writing tickets",
  diagnose: "Diagnosing",
  research: "Researching",
  prototype: "Prototyping",
  wayfinder: "Wayfinding",
};

/** The items by number, in the order GitHub listed them. */
export type Items = Map<number, Item>;

function at<K, V>(map: Map<K, V>, key: K): V {
  const value = map.get(key);
  if (value === undefined) throw new Error(`No entry for ${String(key)}`);
  return value;
}

const labelName = (label: string | { name: string }) =>
  typeof label === "string" ? label : label.name;

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();

const waveOr9 = (item: Item) => item.wave || 9;

/** The items and pull requests, linked: parents and children, blockers, each item's PRs. */
export function build(inputs: Inputs): {
  by: Items;
  prs: Pull[];
  prBy: Map<number, Pull>;
} {
  const building = new Map<number, Building>();
  for (const issue of inputs.issues) {
    const labels = issue.labels.map(labelName).sort();
    const [type, typeFrom] = itemType(issue.title, labels);
    const wave = labels.find((label) => /^wave:\d+$/.test(label));
    building.set(issue.number, {
      n: issue.number,
      title: issue.title,
      url: issue.html_url,
      state: issue.state,
      reason: issue.state_reason ?? null,
      type,
      typeFrom,
      track: labels.find((label) => label.startsWith("track:"))?.slice(6) ?? null,
      wave: wave ? Number(wave.slice(5)) : null,
      size: labels.find((label) => label.startsWith("size:"))?.slice(5) ?? null,
      labels,
      created: iso(issue.created_at),
      closed: iso(issue.closed_at),
      updated: iso(issue.updated_at),
      summary: summary(issue.body),
      parent: null,
      children: [],
      blockedBy: [],
      blocking: [],
      prs: [],
      milestone: issue.milestone?.title ?? null,
      openBlockers: [],
      agents: [],
      status: "",
      statusText: "",
      bodyParent: bodyParent(issue.body),
      bodyBlockers: bodyBlockers(issue.body),
    });
  }
  // Lineage: native sub-issues win; the body's "## Parent" or "Part of #n" fills in.
  for (const [n, kids] of inputs.subs) {
    for (const kid of kids) {
      const child = building.get(kid);
      if (child && building.has(n)) child.parent = n;
    }
  }
  for (const item of building.values()) {
    if (
      item.parent === null &&
      item.bodyParent !== null &&
      building.has(item.bodyParent)
    ) {
      if (item.bodyParent !== item.n) item.parent = item.bodyParent;
    }
  }
  for (const item of building.values()) {
    // A cycle of parents is broken where it is found.
    const seen = new Set([item.n]);
    let parent = item.parent;
    while (parent !== null) {
      if (seen.has(parent)) {
        item.parent = null;
        break;
      }
      seen.add(parent);
      parent = at(building, parent).parent;
    }
  }
  for (const item of sortBy(building.values(), (each) => [each.n])) {
    if (item.parent !== null) at(building, item.parent).children.push(item.n);
  }
  // Blocked-by: native wins; the body's section fills in.
  for (const item of building.values()) {
    const native = inputs.blocks.get(item.n);
    const named = native?.length ? native : item.bodyBlockers;
    item.blockedBy = named
      .filter((b) => building.has(b) && b !== item.n)
      .sort((a, b) => a - b);
  }
  for (const item of building.values()) {
    for (const b of item.blockedBy) at(building, b).blocking.push(item.n);
  }
  const prs: Pull[] = [];
  for (const pull of sortBy(inputs.prs, (each) => [each.number])) {
    const state = pull.merged_at
      ? "merged"
      : pull.state === "closed"
        ? "closed"
        : pull.draft
          ? "draft"
          : "open";
    const refs = prIssueRefs(pull).filter((ref) => building.has(ref));
    const user = pull.user ?? "";
    prs.push({
      n: pull.number,
      title: pull.title,
      url: `${REPO_URL}/pull/${pull.number}`,
      state,
      ci: pull.ci ?? null,
      branch: pull.branch ?? null,
      issues: refs,
      created: iso(pull.created_at),
      merged: iso(pull.merged_at),
      updated: iso(pull.updated_at),
      closed: iso(pull.closed_at),
      bot: user.endsWith("[bot]") || user === "dependabot",
    });
    for (const ref of refs) at(building, ref).prs.push(pull.number);
  }
  const by: Items = new Map();
  for (const [n, item] of building) {
    const { bodyParent: _parent, bodyBlockers: _blockers, ...kept } = item;
    by.set(n, kept);
  }
  return { by, prs, prBy: new Map(prs.map((pr) => [pr.n, pr])) };
}

/** Each item's status and its words, from its state, PRs, CI, builders and labels. */
export function statuses(
  by: Items,
  prBy: Map<number, Pull>,
  boxes: readonly Box[],
): void {
  const active = new Map<number, { box: string; agent: unknown; stage: string }[]>();
  for (const box of boxes) {
    for (const agent of box.agents) {
      if (!agent.issue || ["done", "idle", "stopped"].includes(String(agent.stage)))
        continue;
      const n = Number(agent.issue);
      active.set(n, [
        ...(active.get(n) ?? []),
        { box: box.box, agent: agent.agent ?? null, stage: String(agent.stage) },
      ]);
    }
  }
  for (const item of by.values()) {
    const pulls = item.prs.map((p) => at(prBy, p));
    const open = pulls.filter((p) => p.state === "open" || p.state === "draft");
    const merged = pulls.filter((p) => p.state === "merged");
    item.openBlockers = item.blockedBy.filter((b) => at(by, b).state === "open");
    item.agents = active.get(item.n) ?? [];
    const [firstOpen] = open;
    const [firstAgent] = item.agents;
    if (item.state === "closed") {
      item.status = item.reason === "not_planned" ? "dropped" : "done";
      item.statusText =
        item.status === "dropped"
          ? "Closed, not planned"
          : merged.length
            ? "Merged"
            : "Done";
    } else if (firstOpen && open.some((p) => p.ci === "red")) {
      item.status = "pr-red";
      item.statusText = `PR #${firstOpen.n} open, CI red`;
    } else if (firstAgent) {
      item.status = "in-progress";
      item.statusText = `${capitalize(firstAgent.stage)} on ${firstAgent.box}`;
    } else if (firstOpen) {
      const ci =
        (
          { green: ", CI green", running: ", CI running", none: ", no CI yet" } as Record<
            string,
            string
          >
        )[firstOpen.ci ?? ""] ?? "";
      item.status = "pr-open";
      item.statusText = `PR #${firstOpen.n} open${ci}`;
    } else if (
      item.labels.includes("ready-for-human") ||
      item.labels.includes("needs-info")
    ) {
      item.status = "waiting-owner";
      item.statusText = "Waiting on the Owner";
    } else if (item.openBlockers.length) {
      item.status = "blocked";
      item.statusText = `Blocked by ${item.openBlockers.map((b) => `#${b}`).join(", ")}`;
    } else if (item.labels.includes("needs-triage") || !item.track) {
      item.status = "needs-triage";
      item.statusText = "Not triaged yet";
    } else {
      item.status = "ready";
      item.statusText = "Queued, ready to start";
    }
  }
}

/** The order to work in: by wave, blockers before what they block, then by number. */
export function queueOrder(items: readonly Item[], by: Items): number[] {
  const among = new Set(items.map((item) => item.n));
  const key = new Map(items.map((item) => [item.n, [waveOr9(item), item.n]]));
  const done = new Set<number>();
  const out: number[] = [];
  const remaining = sortBy(among, (n) => at(key, n));
  while (remaining.length) {
    let next = remaining.find((n) =>
      at(by, n).blockedBy.every((b) => done.has(b) || !among.has(b)),
    );
    next ??= remaining[0] as number; // a cycle: the earliest goes first
    out.push(next);
    done.add(next);
    remaining.splice(remaining.indexOf(next), 1);
  }
  return out;
}

function descendants(n: number, by: Items): number[] {
  const out: number[] = [];
  const stack = [...at(by, n).children];
  while (stack.length) {
    const child = stack.pop() as number;
    out.push(child);
    stack.push(...at(by, child).children);
  }
  return out;
}

export interface Sequence {
  currentWave: number | null;
  waves: unknown[];
  lanes: Record<string, Lanes>;
  reasons: Record<string, string>;
  cross: { n: number; track: string; on: number; onTrack: string }[];
  crossGroups: unknown[];
  paths: { target: number; chain: number[] }[];
  longest: number[];
  summary: string;
  moving: number;
  chainOf?: Map<number, number[]>;
}

/** The order of work, from waves, blocked-by links, sub-issue lineage and live status alone. */
export function sequence(by: Items, tracks: Track[]): Sequence {
  const openItems = new Map([...by].filter(([, item]) => item.state === "open"));
  const trackName = (track: string | null) => track || "untriaged";
  for (const item of by.values()) {
    item.unblocksOpen = item.blocking
      .filter((n) => openItems.has(n))
      .sort((a, b) => a - b);
  }
  // Prerequisites: open blockers, and open children (a parent finishes after its children).
  const pre = new Map<number, number[]>();
  for (const [n, item] of openItems) {
    const set = new Set([
      ...item.openBlockers,
      ...item.children.filter((c) => openItems.has(c)),
    ]);
    pre.set(
      n,
      [...set].sort((a, b) => a - b),
    );
  }
  const memo = new Map<number, number[]>();
  const onStack = new Set<number>();
  const chain = (n: number): number[] => {
    const known = memo.get(n);
    if (known) return known;
    if (onStack.has(n)) return [n];
    onStack.add(n);
    let best: number[] = [];
    for (const p of at(pre, n)) {
      const c = chain(p);
      if (c.length > best.length) best = c;
    }
    onStack.delete(n);
    const found = [...best, n];
    memo.set(n, found);
    return found;
  };
  const openNumbers = [...openItems.keys()].sort((a, b) => a - b);
  for (const n of openNumbers) chain(n);

  // Waves.
  const tracked = [...by.values()].filter(
    (item) => item.track && item.status !== "dropped",
  );
  const waveNumbers = [
    ...new Set(tracked.flatMap((item) => (item.wave ? [item.wave] : []))),
  ].sort((a, b) => a - b);
  const openWaves = tracked.flatMap((item) =>
    item.state === "open" && item.wave ? [item.wave] : [],
  );
  const current = openWaves.length ? Math.min(...openWaves) : null;
  const waves = waveNumbers.map((wave) => {
    const inWave = tracked.filter((item) => item.wave === wave);
    const per = [...new Set(inWave.map((item) => item.track as string))]
      .sort()
      .map((id) => {
        const items = inWave.filter((item) => item.track === id);
        return {
          id,
          total: items.length,
          done: items.filter((item) => item.status === "done").length,
          moving: items.filter((item) => MOVING.has(item.status)).length,
          blocked: items.filter((item) => item.status === "blocked").length,
        };
      });
    const done = per.reduce((sum, x) => sum + x.done, 0);
    const total = per.reduce((sum, x) => sum + x.total, 0);
    return {
      wave,
      total,
      done,
      moving: per.reduce((sum, x) => sum + x.moving, 0),
      state:
        done === total
          ? "done"
          : wave === current
            ? "current"
            : done
              ? "started"
              : "later",
      tracks: per,
    };
  });

  // Each workstream's lanes: now, next and later.
  const lanes: Record<string, Lanes> = {};
  for (const track of tracks) {
    const queue = track.queue;
    const now = queue.filter((n) => MOVING.has(at(by, n).status));
    const ready = queue.filter((n) => at(by, n).status === "ready");
    const first = ready.length ? Math.min(...ready.map((n) => waveOr9(at(by, n)))) : null;
    const next = ready.filter((n) => waveOr9(at(by, n)) === first);
    const later = queue.filter((n) => !now.includes(n) && !next.includes(n));
    lanes[track.id] = { now, next, later };
    track.lanes = lanes[track.id];
  }
  const reasons: Record<string, string> = {};
  for (const [n, item] of openItems) {
    let reason: string;
    if (MOVING.has(item.status)) reason = item.statusText;
    else if (item.openBlockers.length) {
      reason = `Waits on ${item.openBlockers
        .map((b) => {
          const on = at(by, b);
          return `#${b}${on.track !== item.track ? ` (${trackName(on.track)})` : ""}`;
        })
        .join(", ")}`;
    } else if (item.status === "waiting-owner") reason = "Waiting on you";
    else if (item.status === "needs-triage") reason = "Not triaged yet, so not sequenced";
    else {
      const kids = item.children.filter((c) => openItems.has(c));
      reason = kids.length
        ? `Finishes after its ${plural(kids.length, "open child", "open children")}`
        : item.wave
          ? `Ready; wave ${item.wave}`
          : "Ready; no wave set";
      const lane = lanes[item.track || ""];
      if (lane?.later.includes(n) && !kids.length) {
        const nextWave = lane.next[0] === undefined ? null : at(by, lane.next[0]).wave;
        if (lane.next.length && item.wave && nextWave) {
          reason = `Ready, but wave ${item.wave} comes after the track's wave ${nextWave} work`;
        }
      }
    }
    reasons[String(n)] = reason;
  }

  // Waits across workstreams.
  const cross: Sequence["cross"] = [];
  for (const n of openNumbers) {
    const item = at(openItems, n);
    for (const b of item.openBlockers) {
      const on = at(by, b);
      if (on.track !== item.track) {
        cross.push({
          n,
          track: trackName(item.track),
          on: b,
          onTrack: trackName(on.track),
        });
      }
    }
  }
  const pairs = new Map<
    string,
    { track: string; onTrack: string; edges: typeof cross }
  >();
  for (const edge of cross) {
    const key = JSON.stringify([edge.track, edge.onTrack]);
    const group = pairs.get(key) ?? {
      track: edge.track,
      onTrack: edge.onTrack,
      edges: [],
    };
    group.edges.push(edge);
    pairs.set(key, group);
  }
  const crossGroups = sortBy(pairs.values(), (group) => [group.track, group.onTrack]);

  // Critical paths: to every open map or PRD, and the longest chain of all.
  const paths = sortBy(openItems.keys(), (n) => [n !== 75, n])
    .filter((n) => ["map", "prd"].includes(at(openItems, n).type))
    .map((n) => ({ target: n, chain: at(memo, n) }));
  let longest: number[] = [];
  for (const n of openNumbers)
    if (at(memo, n).length > longest.length) longest = at(memo, n);

  const moving = [...openItems.values()].filter((item) => MOVING.has(item.status)).length;
  let text = `${current ? `Wave ${current} is the current wave` : "No waves set"}.`;
  if (current) {
    const wave = waves.find((w) => w.wave === current);
    if (wave) text += ` It has ${wave.done} of ${wave.total} done.`;
  }
  if (cross.length) {
    text += ` ${plural(cross.length, "item waits", "items wait")} on another workstream.`;
  }
  if (longest.length > 1) {
    text += ` The longest waiting chain is ${longest.length} items: ${longest.map((n) => `#${n}`).join(" then ")}.`;
  }
  return {
    currentWave: current,
    waves,
    lanes,
    reasons,
    cross,
    crossGroups,
    paths,
    longest,
    summary: text,
    moving,
    chainOf: memo,
  };
}

function phaseOfLabel(item: Item): [string | null, string | null] {
  if (item.labels.includes("phase:pre-handoff")) return ["pre", "label"];
  if (item.labels.includes("phase:post-handoff")) return ["post", "label"];
  const milestone = (item.milestone ?? "").toLowerCase();
  if (milestone.includes("handoff")) {
    return /after|post/.test(milestone) ? ["post", "milestone"] : ["pre", "milestone"];
  }
  return [null, null];
}

/**
 * Before or after the handoff, from, in order: a `phase:pre-handoff` or `phase:post-handoff`
 * label, a milestone named "Handoff" (before) or "After handoff" (after), the nearest parent's
 * phase; and whatever the handoff goal waits on (its open children and blockers, all the way
 * down) counts as before. The goal is the one issue labelled `goal:handoff`.
 */
export function handoff(by: Items, tracks: readonly Track[], seq: Sequence) {
  const goals = [...by]
    .filter(([, item]) => item.labels.includes("goal:handoff"))
    .map(([n]) => n)
    .sort((a, b) => a - b);
  const goal = goals.find((n) => at(by, n).state === "open") ?? goals[0] ?? null;
  for (const item of by.values()) [item.phase, item.phaseFrom] = phaseOfLabel(item);
  for (const item of by.values()) {
    if (item.phase !== null) continue;
    let parent = item.parent;
    while (parent !== null) {
      const up = at(by, parent);
      if (up.phase) {
        item.phase = up.phase;
        item.phaseFrom = "parent";
        break;
      }
      parent = up.parent;
    }
  }
  if (goal !== null) {
    const goalItem = at(by, goal);
    goalItem.phase = "goal";
    goalItem.phaseFrom = "label";
    const seen = new Set<number>();
    const stack = [goal];
    while (stack.length) {
      const n = stack.pop() as number;
      const item = at(by, n);
      const waits = [...new Set([...item.blockedBy, ...item.children])].sort(
        (a, b) => a - b,
      );
      for (const m of waits) {
        if (seen.has(m) || m === goal) continue;
        seen.add(m);
        const waiting = at(by, m);
        if (waiting.phase === null) {
          waiting.phase = "pre";
          waiting.phaseFrom = "goal";
        }
        if (waiting.phase !== "post") stack.push(m);
      }
    }
  }
  const all = [...by.values()];
  const openItems = all.filter(
    (item) => item.state === "open" && item.status !== "dropped",
  );
  const pre = all.filter((item) => item.phase === "pre" && item.status !== "dropped");
  const order = new Map<number, number>();
  for (const track of tracks) {
    for (const [i, n] of track.queue.entries()) order.set(n, i);
  }
  const postLanes = tracks.flatMap((track) => {
    const queue = track.queue.filter((n) => at(by, n).phase === "post");
    return queue.length ? [{ id: track.id, queue }] : [];
  });
  const postUntracked = openItems
    .filter((item) => item.phase === "post" && !item.track)
    .map((item) => item.n)
    .sort((a, b) => a - b);
  const unplaced = sortBy(
    openItems.filter((item) => item.phase === null).map((item) => item.n),
    (n) => [at(by, n).track === null, at(by, n).track ?? "", order.get(n) ?? 999, n],
  );
  const chain =
    goal !== null && at(by, goal).state === "open"
      ? (seq.chainOf?.get(goal) ?? [goal])
      : [];
  const preDone = pre.filter((item) => item.status === "done").length;
  let text: string;
  if (goal === null) {
    text = "The handoff isn't marked on GitHub yet: no issue has the goal:handoff label.";
  } else if (at(by, goal).state === "closed") {
    text = `Handoff reached: #${goal} is closed.`;
  } else {
    text = `Handoff (#${goal}): ${preDone} of ${pre.length} items before it are done.`;
    if (chain.length > 1) {
      text += ` Its longest open chain is ${chain.length - 1} item${chain.length > 2 ? "s" : ""}.`;
    }
  }
  const postCount =
    postLanes.reduce((sum, lane) => sum + lane.queue.length, 0) + postUntracked.length;
  text += ` ${postCount} open item${postCount !== 1 ? "s" : ""} planned for after the handoff; ${unplaced.length} not placed yet.`;
  const conflicts = sortBy(openItems, (item) => [item.n])
    .filter((item) => item.phase === "pre" || item.phase === "goal")
    .flatMap((item) =>
      item.openBlockers
        .filter((b) => at(by, b).phase === "post")
        .map((b) => ({ n: item.n, on: b })),
    );
  if (conflicts.length) {
    const one = conflicts.length === 1;
    text += ` ${conflicts.length} item${one ? "" : "s"} before the handoff wait${one ? "s" : ""} on work planned for after it.`;
  }
  return {
    goal,
    summary: text,
    conflicts,
    pre: {
      total: pre.length,
      done: preDone,
      open: sortBy(
        pre.filter((item) => item.state === "open").map((item) => item.n),
        (n) => [order.get(n) ?? 999, n],
      ),
    },
    chain,
    postLanes,
    postUntracked,
    unplaced,
  };
}

/**
 * The one ordered roadmap: from `docs/roadmap/order.txt`, else `rank:<n>` labels, else the
 * derived order (waves, then blockers before what they block). Open items the order leaves out
 * follow it, in the derived order.
 */
export function singleLine(by: Items, prBy: Map<number, Pull>, order: number[] | null) {
  const openSet = new Set(
    [...by].filter(([, item]) => item.state === "open").map(([n]) => n),
  );
  const derived = queueOrder(
    [...openSet].map((n) => at(by, n)),
    by,
  );
  const rankedByLabel = sortBy(
    [...by].flatMap(([n, item]) =>
      item.labels.flatMap((label) => {
        const match = /^rank:(\d+)$/.exec(label);
        return match ? [[Number(match[1]), n] as const] : [];
      }),
    ),
    (pair) => [pair[0], pair[1]],
  );
  const problems: { kind: string; n: number; on?: number }[] = [];
  let source: "file" | "labels" | "derived";
  const listed: number[] = [];
  if (order !== null) {
    source = "file";
    const seen = new Set<number>();
    for (const n of order) {
      if (!by.has(n)) problems.push({ kind: "missing", n });
      else if (seen.has(n)) problems.push({ kind: "twice", n });
      else {
        seen.add(n);
        listed.push(n);
      }
    }
  } else if (rankedByLabel.length) {
    source = "labels";
    for (const [, n] of rankedByLabel) if (!listed.includes(n)) listed.push(n);
  } else source = "derived";
  let done = listed.filter((n) => !openSet.has(n));
  let line = listed.filter((n) => openSet.has(n));
  const inLine = new Set(line);
  const unranked = source !== "derived" ? derived.filter((n) => !inLine.has(n)) : [];
  if (source === "derived") line = derived;
  const full = [...line, ...unranked];
  const positions = new Map(full.map((n, i) => [n, i + 1]));
  for (const n of full) {
    // An item placed before something it waits on.
    for (const b of at(by, n).openBlockers) {
      const blocker = positions.get(b);
      if (blocker !== undefined && blocker > at(positions, n)) {
        problems.push({ kind: "early", n, on: b });
      }
    }
  }
  const now: number[] = [];
  for (const n of full) {
    const item = at(by, n);
    let words = item.agents[0] ? (NOW_TEXT[item.agents[0].stage] ?? "") : "";
    const open = item.prs
      .map((p) => at(prBy, p))
      .filter((p) => p.state === "open" || p.state === "draft");
    if (open[0] && !words) {
      words =
        (
          { red: "CI red", running: "In CI", green: "Ready to merge" } as Record<
            string,
            string
          >
        )[open[0].ci ?? ""] ?? "PR open";
    }
    if (words) {
      item.now = words;
      now.push(n);
    }
  }
  if (done.length && source !== "derived") done = done.reverse();
  else {
    done = sortBy(
      [...by].filter(([, item]) => item.status === "done" && item.track).map(([n]) => n),
      (n) => [at(by, n).closed ?? ""],
      true,
    ).slice(0, 30);
  }
  const types = [...new Set(full.map((n) => at(by, n).type))].sort();
  const sourceText = {
    file: `Order from ${ORDER_FILE} on main`,
    labels: "Order from rank labels on the issues",
    derived:
      "No order written yet, so this is the order worked out from waves and blockers",
  }[source];
  let text = `${full.length} open items in one line.`;
  if (now.length) {
    text += ` Now: ${now
      .slice(0, 4)
      .map((n) => `#${n} ${(at(by, n).now ?? "").toLowerCase()}`)
      .join(", ")}${now.length <= 4 ? "." : `, and ${now.length - 4} more.`}`;
  }
  if (unranked.length) {
    text += ` ${unranked.length} open item${unranked.length !== 1 ? "s are" : " is"} not in the order yet.`;
  }
  const early = problems.filter((p) => p.kind === "early").length;
  if (early) {
    text += ` ${early} item${early !== 1 ? "s come" : " comes"} before something ${early !== 1 ? "they wait" : "it waits"} on.`;
  }
  return {
    source,
    sourceText,
    file: ORDER_FILE,
    line,
    unranked,
    positions: Object.fromEntries([...positions].map(([n, p]) => [String(n), p])),
    now,
    done,
    problems,
    types,
    summary: text,
  };
}

/** The workstreams: one per `track:` label, each with its queue, counts and summary. */
export function tracks(by: Items): Track[] {
  const ids = [
    ...new Set([...by.values()].flatMap((item) => (item.track ? [item.track] : []))),
  ].sort();
  const out = ids.map((id): Track => {
    const items = [...by.values()].filter((item) => item.track === id);
    const queue = queueOrder(
      items.filter((item) => item.state === "open"),
      by,
    );
    const counts = Object.fromEntries(
      STATUS_ORDER.map((status) => [
        status,
        items.filter((item) => item.status === status).length,
      ]),
    ) as Record<(typeof STATUS_ORDER)[number], number>;
    const done = counts.done;
    const total = items.length - counts.dropped;
    const parents = sortBy(
      new Set(
        items
          .filter((item) => item.children.length || PARENT_TYPES.has(item.type))
          .map((item) => item.n),
      ),
      (n) => [at(by, n).state !== "open", n],
    );
    const moving = counts["in-progress"] + counts["pr-open"] + counts["pr-red"];
    const next = queue.map((n) => at(by, n)).find((item) => item.status === "ready");
    const waves = [
      ...new Set(
        queue.flatMap((n) => (at(by, n).wave ? [at(by, n).wave as number] : [])),
      ),
    ].sort((a, b) => a - b);
    let text = total ? `${done} of ${total} done. ` : "";
    text += moving ? `${plural(moving, "item")} moving` : "Nothing moving";
    if (counts.blocked) text += `, ${counts.blocked} blocked`;
    if (counts["waiting-owner"]) text += `, ${counts["waiting-owner"]} waiting on you`;
    text += ".";
    if (next) text += ` Next up: #${next.n} ${next.title}.`;
    if (waves.length) {
      text += ` Open work sits in wave ${waves[0]}${waves.length > 1 ? ` to ${waves[waves.length - 1]}.` : "."}`;
    }
    return {
      id,
      total,
      done,
      counts,
      queue,
      parents,
      summary: text,
      wave: waves[0] ?? null,
    };
  });
  return sortBy(out, (track) => [
    track.wave || 9,
    -(
      (track.counts["in-progress"] ?? 0) +
      (track.counts["pr-open"] ?? 0) +
      (track.counts["pr-red"] ?? 0)
    ),
    track.id,
  ]);
}

/** The whole `roadmap.json` document, less its hash and change time, for `now`. */
export function assemble(inputs: Inputs, now: number): Record<string, unknown> {
  const boxes = inputs.builders;
  const { by, prs, prBy } = build(inputs);
  statuses(by, prBy, boxes);
  const trackList = tracks(by);
  const seq = sequence(by, trackList);
  const hand = handoff(by, trackList, seq);
  const single = singleLine(by, prBy, inputs.order);
  if (single.source === "file" || single.source === "labels") {
    // The one order rules every other view: workstream queues and lanes follow it.
    const positions = new Map(
      Object.entries(single.positions).map(([n, p]) => [Number(n), p]),
    );
    const rank = (list: number[]) =>
      sortBy(list, (n) => [positions.get(n) ?? 10 ** 6, list.indexOf(n)]);
    for (const track of trackList) {
      track.queue = rank(track.queue);
      if (track.lanes) {
        track.lanes = {
          now: rank(track.lanes.now),
          next: rank(track.lanes.next),
          later: rank(track.lanes.later),
        };
      }
    }
    for (const [id, lanes] of Object.entries(seq.lanes)) {
      seq.lanes[id] = {
        now: rank(lanes.now),
        next: rank(lanes.next),
        later: rank(lanes.later),
      };
    }
  }
  delete seq.chainOf;
  const all = [...by.values()];
  const untracked = all
    .filter((item) => item.state === "open" && !item.track)
    .map((item) => item.n)
    .sort((a, b) => a - b);
  const roots = sortBy(
    all
      .filter((item) => item.parent === null && item.children.length)
      .map((item) => item.n),
    (n) => [at(by, n).state !== "open", n],
  );
  for (const item of all) {
    if (item.children.length) {
      const below = descendants(item.n, by);
      item.progress = {
        done: below.filter((c) => at(by, c).status === "done").length,
        total: below.filter((c) => at(by, c).status !== "dropped").length,
      };
    }
    const lineage: number[] = [];
    let parent = item.parent;
    while (parent !== null) {
      lineage.push(parent);
      parent = at(by, parent).parent;
    }
    item.lineage = lineage.reverse();
    item.history = inputs.history.get(item.n) ?? [];
  }
  const openItems = all.filter((item) => item.state === "open");
  const trackedItems = all.filter((item) => item.track);
  const roadmapDone = trackedItems.filter((item) => item.status === "done").length;
  const roadmapTotal = trackedItems.filter((item) => item.status !== "dropped").length;
  const counts = Object.fromEntries(
    STATUS_ORDER.map((status) => [
      status,
      openItems.filter((item) => item.status === status).length,
    ]),
  ) as Record<(typeof STATUS_ORDER)[number], number>;
  const openPrs = prs.filter((pr) => pr.state === "open" || pr.state === "draft");
  const dayAgo = stamp(now - 24 * 3600_000);
  const merged24 = sortBy(
    prs.filter((pr) => pr.state === "merged" && (pr.merged ?? "") >= dayAgo),
    (pr) => [pr.merged ?? ""],
    true,
  );
  const agentsLive = boxes.reduce(
    (sum, box) => sum + box.agents.filter((agent) => agent.stage !== "done").length,
    0,
  );
  const moving = counts["in-progress"] + counts["pr-open"] + counts["pr-red"];
  let headline = `${roadmapDone} of ${roadmapTotal} roadmap items done (${roadmapTotal ? pyRound((100 * roadmapDone) / roadmapTotal) : 0}%). `;
  headline += `${plural(moving, "item")} moving, ${openPrs.length} open PRs`;
  if (counts["pr-red"]) headline += ` (${counts["pr-red"]} red)`;
  headline += `, ${plural(merged24.length, "merge")} in the last 24 hours.`;
  if (counts["waiting-owner"]) {
    headline += ` ${plural(counts["waiting-owner"], "item waits", "items wait")} on you.`;
  }
  return {
    repo: REPO,
    repoUrl: REPO_URL,
    source: inputs.source,
    ci: inputs.ci,
    headline,
    counts,
    roadmap: { done: roadmapDone, total: roadmapTotal },
    tracks: trackList,
    untracked,
    roots,
    sequence: seq,
    handoff: hand,
    single,
    openPrs: openPrs.map((pr) => pr.n).sort((a, b) => a - b),
    merged24: merged24.map((pr) => pr.n),
    builders: boxes,
    agentsLive,
    items: Object.fromEntries(
      sortBy(by.keys(), (n) => [n]).map((n) => [String(n), at(by, n)]),
    ),
    prs: Object.fromEntries(prs.map((pr) => [String(pr.n), pr])),
  };
}

/** Rounds half to even, as Python's `round` does. */
function pyRound(value: number): number {
  const floor = Math.floor(value);
  const diff = value - floor;
  if (diff > 0.5) return floor + 1;
  if (diff < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

/** The document's text and its content hash: the first 16 hex digits of its SHA-256. */
export function contentOf(document: Record<string, unknown>): {
  text: string;
  hash: string;
} {
  const text = canonicalJson(document);
  return { text, hash: createHash("sha256").update(text).digest("hex").slice(0, 16) };
}
