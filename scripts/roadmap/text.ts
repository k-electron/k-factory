/**
 * Reading an issue's text for the roadmap dashboard (ticket 576): its summary line, its parent and
 * blockers named in the body, its kind of work, and the issues a pull request closes. Pure and
 * deterministic: the same text always reads the same.
 */

export const TYPE_LABELS: Readonly<Record<string, string>> = {
  "type:prd": "prd",
  "type:map": "map",
  "type:grill": "grill",
  "type:research": "research",
  "type:prototype": "prototype",
  "type:spec": "spec",
  "type:ticket": "ticket",
  "type:direct": "direct",
  "type:flake": "flake",
  "type:bug": "bug",
  "type:diagnose": "diagnose",
  "type:triage": "triage",
  "type:docs": "docs",
  "type:chore": "chore",
  "wayfinder:map": "map",
  "wayfinder:grilling": "grill",
  "wayfinder:research": "research",
  "wayfinder:prototype": "prototype",
  spec: "spec",
};

const TITLE_TYPES: readonly [RegExp, string][] = [
  [/^PRD\b/i, "prd"],
  [/^Map\b/i, "map"],
  [/^Spec\b/i, "spec"],
  [/^Grill/i, "grill"],
  [/^Research\b/i, "research"],
  [/^Prototype\b/i, "prototype"],
  [/^Diagnose\b/i, "diagnose"],
  [/^Triage\b/i, "triage"],
  [/^Retro\b/i, "docs"],
];

export const PARENT_TYPES: ReadonlySet<string> = new Set([
  "prd",
  "map",
  "spec",
  "grill",
  "research",
  "prototype",
]);

const SUMMARY_SECTIONS = [
  "What to build",
  "Intent",
  "Question",
  "Destination",
  "Problem Statement",
  "Problem",
  "What happens",
  "What fails",
  "What failed",
  "What this is",
  "Gap",
  "Ask",
  "Why",
  "Solution",
];

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The text under a `##` or `###` heading that starts with `name`, up to the next heading. */
export function section(body: string, name: string): string | null {
  const heading = new RegExp(
    `^#{2,3}\\s*${escapeRegExp(name)}[^\\n]*\\n([\\s\\S]*?)(?=^#{1,3}\\s|(?![\\s\\S]))`,
    "m",
  );
  return heading.exec(body)?.[1] ?? null;
}

/** The first real paragraph of markdown as plain text, cut at a sentence near `limit`. */
export function plain(text: string, limit = 240): string {
  let t = text.replace(/```[\s\S]*?```/g, " ");
  t = t.replace(/<!--[\s\S]*?-->/g, " ");
  t = t.replace(/^\s*---\s*$[\s\S]*/m, " "); // the footer and all after it
  t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, " ");
  t = t.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  t = t.replace(/[*_`>#|]/g, "");
  t = t.replace(/^\s*[-+]\s+(\[[ xX]\]\s*)?/gm, "");
  const paras = t
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => [...p].length > 20 && !/^(Parent|Part of|Blocked by)\b/.test(p));
  const first = paras[0];
  if (first === undefined) return "";
  const points = [...first];
  if (points.length <= limit) return first;
  const cut = points.slice(0, limit).join("");
  const dot = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "));
  if (dot > 80) return cut.slice(0, dot + 1);
  const space = cut.lastIndexOf(" ");
  return `${space === -1 ? cut : cut.slice(0, space)}…`;
}

/** An issue's one-line summary: from its first known section, else its first paragraph. */
export function summary(body: string | null | undefined): string {
  const text = body ?? "";
  for (const name of SUMMARY_SECTIONS) {
    const found = section(text, name);
    if (found && plain(found)) return plain(found);
  }
  return plain(text.replace(/^#{1,3}.*$/gm, ""));
}

/** Every `#<n>` in `text`, once each, in order. */
export function nums(text: string | null | undefined): number[] {
  const found = new Set<number>();
  for (const match of (text ?? "").matchAll(/#(\d+)\b/g)) found.add(Number(match[1]));
  return [...found].sort((a, b) => a - b);
}

/** The parent an issue's body names: its `## Parent` section, or a `Part of #n` line. */
export function bodyParent(body: string | null | undefined): number | null {
  const text = body ?? "";
  const parent = section(text, "Parent");
  if (parent !== null) {
    const named = nums(parent.split("\n\n")[0]);
    if (named.length === 1) return named[0] ?? null;
    if (named.length > 1) return named[0] ?? null;
  }
  const line = /^(?:Part of|Parent:)\s*#(\d+)/im.exec(text);
  return line ? Number(line[1]) : null;
}

/** The blockers an issue's body names: its `## Blocked by` section and "Blocked by #n" phrases. */
export function bodyBlockers(body: string | null | undefined): number[] {
  const text = body ?? "";
  const out = new Set<number>();
  const blocked = section(text, "Blocked by");
  if (blocked !== null) for (const n of nums(blocked)) out.add(n);
  for (const match of text.matchAll(/\bBlocked by\s+((?:#\d+(?:,\s*|\s+and\s+)?)+)/gi)) {
    for (const n of nums(match[1])) out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}

/** An issue's kind of work and where it was read from: its label, its title, or a guess. */
export function itemType(title: string, labels: readonly string[]): [string, string] {
  for (const label of labels) {
    const type = TYPE_LABELS[label];
    if (label.startsWith("type:") && type) return [type, "label"];
  }
  for (const label of labels) {
    const type = TYPE_LABELS[label];
    if (type) return [type, "label"];
  }
  for (const [title_, type] of TITLE_TYPES)
    if (title_.test(title)) return [type, "title"];
  if (labels.includes("track:flakes") || /\bflak/i.test(title))
    return ["flake", "derived"];
  if (labels.includes("bug")) return ["bug", "derived"];
  if (labels.includes("size:direct")) return ["direct", "derived"];
  if (labels.includes("size:large")) return ["spec", "derived"];
  if (labels.includes("documentation")) return ["docs", "derived"];
  return ["ticket", "derived"];
}

/** The issues a pull request is for: closing keywords, `(#n)` in its title, its branch name. */
export function prIssueRefs(pull: {
  title: string;
  body: string | null;
  branch: string | null;
}): number[] {
  const text = `${pull.body ?? ""}\n${pull.title}`;
  const refs = new Set<number>();
  for (const match of text.matchAll(
    /\b(close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)/gi,
  )) {
    refs.add(Number(match[2]));
  }
  for (const match of pull.title.matchAll(/\((?:#|ticket |issue )(\d+)\)/gi)) {
    refs.add(Number(match[1]));
  }
  const branch =
    /^(?:ticket|issue|fix|direct|grill|spec|research|proto(?:type)?)[-/](\d+)/.exec(
      pull.branch ?? "",
    );
  if (branch) refs.add(Number(branch[1]));
  return [...refs].sort((a, b) => a - b);
}

/** "1 item", "2 items": `k` and the word, its plural when `k` isn't 1. */
export function plural(k: number, word: string, many?: string): string {
  return `${k} ${k === 1 ? word : (many ?? `${word}s`)}`;
}

/** A timestamp in GitHub's form, seconds and `Z`. */
export function iso(time: string | null | undefined): string | null {
  return time ? time.replace("+00:00", "Z") : null;
}

/** `ms` as `2026-12-14T04:00:00Z`. */
export function stamp(ms: number): string {
  return new Date(Math.floor(ms / 1000) * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
}

/** Minutes from `time` to `now`; a huge number when there is no time or it can't be read. */
export function ageMinutes(time: string | null | undefined, now: number): number {
  if (!time) return 1e9;
  const at = Date.parse(time);
  return Number.isNaN(at) ? 1e9 : (now - at) / 60_000;
}

/** Compares two lists element by element, as tuples sort: false before true, then numbers, then text. */
export function byTuple(a: readonly unknown[], b: readonly unknown[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const x = a[i];
    const y = b[i];
    if (x === y) continue;
    if (typeof x === "boolean" || typeof y === "boolean") return Number(x) - Number(y);
    if (typeof x === "number" && typeof y === "number") return x - y;
    return String(x) < String(y) ? -1 : 1;
  }
  return a.length - b.length;
}

/**
 * Sorts a copy of `list` by the tuple `key` gives each item, highest first when `descending`;
 * equal keys keep their order either way, as a stable sort does.
 */
export function sortBy<T>(
  list: Iterable<T>,
  key: (item: T) => readonly unknown[],
  descending = false,
): T[] {
  const sign = descending ? -1 : 1;
  return [...list]
    .map((item, index) => ({ item, key: key(item), index }))
    .sort((a, b) => sign * byTuple(a.key, b.key) || a.index - b.index)
    .map((entry) => entry.item);
}

/**
 * JSON with every object's keys sorted and no spaces, so the same data is always the same text,
 * whatever order it was built in. Written by hand: `JSON.stringify` puts keys that look like
 * numbers first, in numeric order.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object") {
    const fields = Object.entries(value as Record<string, unknown>)
      .filter(([, each]) => each !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, each]) => `${JSON.stringify(key)}:${canonicalJson(each)}`);
    return `{${fields.join(",")}}`;
  }
  return JSON.stringify(value);
}
