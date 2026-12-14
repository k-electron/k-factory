/**
 * Generating `roadmap.json` (ticket 576): read GitHub through the Owner's own `gh` sign-in, the
 * order from `docs/roadmap/order.txt` on main and the builders' state, assemble the document, and
 * write it only when its content changed. `checked.json` says when GitHub was last read.
 */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { gitEnv } from "../../src/server/git-env.ts";
import { dataDir, load, REPO_ROOT, writeWhole } from "./files.ts";
import {
  assemble,
  type Box,
  type CiState,
  contentOf,
  type HistoryEntry,
  type Inputs,
  ORDER_FILE,
  type RawIssue,
  type RawPull,
  REPO,
} from "./model.ts";
import { ageMinutes, canonicalJson, sortBy, stamp } from "./text.ts";

const run = promisify(execFile);

/** Runs `gh api` with GET fields; waits out a rate limit twice before giving up. */
export type Gh = (
  path: string,
  fields?: Record<string, string | number>,
) => Promise<unknown>;

export function ghCli(program = "gh"): Gh {
  return async (path, fields = {}) => {
    const args = ["api", "-X", "GET", path];
    for (const [key, value] of Object.entries(fields)) args.push("-f", `${key}=${value}`);
    for (let attempt = 0; ; attempt++) {
      try {
        const { stdout } = await run(program, args, { maxBuffer: 256 * 1024 * 1024 });
        return JSON.parse(stdout || "null");
      } catch (caught) {
        const stderr = String((caught as { stderr?: string }).stderr ?? "");
        if (/rate limit/i.test(stderr) && attempt < 2) {
          await new Promise((done) => setTimeout(done, 20_000));
          continue;
        }
        throw new Error(`gh api ${path}: ${stderr.trim().slice(0, 300)}`);
      }
    }
  };
}

async function pages<T>(
  gh: Gh,
  path: string,
  fields: Record<string, string> = {},
): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= 20; page++) {
    const got = (await gh(path, { ...fields, per_page: 100, page })) as T[];
    out.push(...got);
    if (got.length < 100) break;
  }
  return out;
}

async function ciState(gh: Gh, sha: string): Promise<CiState> {
  const { check_runs: runs } = (await gh(`repos/${REPO}/commits/${sha}/check-runs`, {
    per_page: 100,
  })) as { check_runs: { status: string; conclusion: string | null }[] };
  if (!runs.length) return "none";
  const failed = [
    "failure",
    "timed_out",
    "cancelled",
    "action_required",
    "startup_failure",
  ];
  if (runs.some((r) => failed.includes(r.conclusion ?? ""))) return "red";
  if (runs.some((r) => r.status !== "completed")) return "running";
  return "green";
}

interface EdgeCache {
  [issue: string]: { u: string; s: number[]; b: number[] };
}

interface GhIssue extends RawIssue {
  issue_dependencies_summary?: { total_blocked_by?: number } | null;
}

interface GhPull {
  number: number;
  title: string;
  body: string | null;
  state: string;
  draft?: boolean;
  merged_at: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  head: { ref: string; sha: string };
  user?: { login?: string } | null;
}

/**
 * Everything GitHub holds for the roadmap: issues, pull requests with CI while open, each issue's
 * sub-issues and blocked-by links (read again only for an issue updated since the last read), and
 * CI on main.
 */
export async function fetchGitHub(gh: Gh, dir: string) {
  const raw = await pages<GhIssue>(gh, `repos/${REPO}/issues`, {
    state: "all",
    sort: "created",
    direction: "asc",
  });
  const issues = raw.filter((issue) => !("pull_request" in issue) || !issue.pull_request);
  const pulls = await pages<GhPull>(gh, `repos/${REPO}/pulls`, {
    state: "all",
    sort: "created",
    direction: "asc",
  });
  const cachePath = join(dir, ".cache", "edges.json");
  const cache = load<EdgeCache>(cachePath, {});
  const subs = new Map<number, number[]>();
  const blocks = new Map<number, number[]>();
  for (const issue of issues) {
    const key = String(issue.number);
    const cached = cache[key];
    if (cached && cached.u === issue.updated_at) {
      subs.set(issue.number, cached.s);
      blocks.set(issue.number, cached.b);
      continue;
    }
    const s = issue.sub_issues_summary?.total
      ? (
          await pages<{ number: number }>(gh, `repos/${REPO}/issues/${key}/sub_issues`)
        ).map((x) => x.number)
      : [];
    const b = issue.issue_dependencies_summary?.total_blocked_by
      ? (
          await pages<{ number: number }>(
            gh,
            `repos/${REPO}/issues/${key}/dependencies/blocked_by`,
          )
        ).map((x) => x.number)
      : [];
    subs.set(
      issue.number,
      [...s].sort((x, y) => x - y),
    );
    blocks.set(
      issue.number,
      [...b].sort((x, y) => x - y),
    );
    cache[key] = {
      u: issue.updated_at,
      s: subs.get(issue.number) ?? [],
      b: blocks.get(issue.number) ?? [],
    };
  }
  writeWhole(cachePath, canonicalJson(cache));
  const prs: RawPull[] = [];
  for (const pull of pulls) {
    prs.push({
      number: pull.number,
      title: pull.title,
      body: pull.body ?? "",
      state: pull.state,
      draft: pull.draft ?? false,
      merged_at: pull.merged_at,
      created_at: pull.created_at,
      updated_at: pull.updated_at,
      closed_at: pull.closed_at,
      branch: pull.head.ref,
      sha: pull.head.sha,
      user: pull.user?.login ?? null,
      ci: pull.state === "open" ? await ciState(gh, pull.head.sha) : null,
    });
  }
  const { sha: mainSha } = (await gh(`repos/${REPO}/commits/main`)) as { sha: string };
  return {
    issues,
    prs,
    subs,
    blocks,
    ci: { main: await ciState(gh, mainSha), mainSha: mainSha.slice(0, 7) },
  };
}

/** The issue numbers of an order file's text: each line that starts with `#<n>`, first first. */
export function orderOf(text: string): number[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const match = /^\s*#(\d+)\b/.exec(line);
    return match ? [Number(match[1])] : [];
  });
}

/**
 * The single order as it is on main: from GitHub, else from the clone's `origin/main` as last
 * fetched; null when neither can be read.
 */
export async function fetchOrder(gh: Gh, repo = REPO_ROOT): Promise<number[] | null> {
  try {
    const { content } = (await gh(`repos/${REPO}/contents/${ORDER_FILE}`, {
      ref: "main",
    })) as {
      content: string;
    };
    return orderOf(Buffer.from(content, "base64").toString("utf8"));
  } catch {
    try {
      const { stdout } = await run(
        "git",
        ["-C", repo, "show", `origin/main:${ORDER_FILE}`],
        { env: gitEnv() },
      );
      return orderOf(stdout);
    } catch {
      return null;
    }
  }
}

/**
 * The builders as `builders.json` has them, less agents done more than 6 hours ago, and each
 * issue's history from the agents' report logs (`state/<box>/<agent>.log`, last 30 entries).
 */
export function readBuilders(dir: string, now: number) {
  const file = load<{ builders?: Box[] }>(join(dir, "builders.json"), {});
  const boxes = sortBy(
    (file.builders ?? []).map((box) => ({
      ...box,
      agents: sortBy(
        box.agents.filter(
          (agent) => !(agent.stage === "done" && ageMinutes(agent.updated, now) > 360),
        ),
        (agent) => [
          agent.stage === "done",
          agent.stage === "idle",
          String(agent.agent ?? ""),
        ],
      ),
    })),
    (box) => [box.box !== "main", box.box],
  );
  const history = new Map<number, HistoryEntry[]>();
  const stateDir = join(dir, "state");
  const boxDirs = existsSync(stateDir)
    ? readdirSync(stateDir)
        .filter((name) => statSync(join(stateDir, name)).isDirectory())
        .sort()
    : [];
  for (const box of boxDirs) {
    const logs = readdirSync(join(stateDir, box))
      .filter((name) => name.endsWith(".log"))
      .sort();
    for (const log of logs) {
      const lines = readFileSync(join(stateDir, box, log), "utf8").split("\n");
      if (lines[lines.length - 1] === "") lines.pop();
      for (const line of lines.slice(-400)) {
        let entry: HistoryEntry;
        try {
          entry = JSON.parse(line) as HistoryEntry;
        } catch {
          continue;
        }
        if (!entry?.issue) continue;
        const n = Number(entry.issue);
        history.set(n, [...(history.get(n) ?? []), entry]);
      }
    }
  }
  for (const [n, entries] of history) {
    history.set(n, sortBy(entries, (entry) => [entry.at ?? ""]).slice(-30));
  }
  return { boxes, history };
}

/** What a generation did: when, whether the content changed, and its hash. */
export interface Generated {
  checkedAt: string;
  changed: boolean;
  hash: string;
  issues: number;
  prs: number;
  agents: number;
}

/** Writes the document when its content hash differs from the last, and `checked.json` always. */
export function writeRoadmap(
  dir: string,
  document: Record<string, unknown>,
  now: number,
): { changed: boolean; hash: string; checkedAt: string } {
  mkdirSync(dir, { recursive: true });
  const { hash } = contentOf(document);
  const path = join(dir, "roadmap.json");
  const old = load<{ contentHash?: string }>(path, {}).contentHash;
  const checkedAt = stamp(now);
  const changed = old !== hash;
  if (changed) {
    writeWhole(
      path,
      canonicalJson({ ...document, contentHash: hash, changedAt: checkedAt }),
    );
  }
  writeWhole(
    join(dir, "checked.json"),
    JSON.stringify({ checkedAt, contentHash: hash, source: document.source }),
  );
  return { changed, hash, checkedAt };
}

/** Reads GitHub and the builders' files and writes the roadmap; `now` is the read's time. */
export async function generate(
  options: { gh?: Gh; dir?: string; now?: () => number } = {},
): Promise<Generated> {
  const gh = options.gh ?? ghCli();
  const dir = options.dir ?? dataDir();
  const fetched = await fetchGitHub(gh, dir);
  const order = await fetchOrder(gh);
  const now = (options.now ?? Date.now)();
  const { boxes, history } = readBuilders(dir, now);
  const inputs: Inputs = { ...fetched, source: "rest", order, builders: boxes, history };
  const document = assemble(inputs, now);
  const written = writeRoadmap(dir, document, now);
  return {
    ...written,
    issues: fetched.issues.length,
    prs: fetched.prs.length,
    agents: document.agentsLive as number,
  };
}
