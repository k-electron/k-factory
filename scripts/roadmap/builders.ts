/**
 * The Builders view's data (ticket 576): every git worktree of a k-factory clone on this box is
 * one agent, its issue from the branch name, its stage from its PR and CI, its last activity from
 * file and git times, live or not from running processes. `builders.json` merges each box's scan
 * with agents' own reports and the subagents the hooks saw. Deterministic: decided from facts,
 * not from what an agent last said. Never writes to a repo: read-only git commands only.
 *
 * A port of the cloud build boxes' `kfhook.py` scan and merge, unchanged in behaviour.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readlinkSync, realpathSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { gitEnv } from "../../src/server/git-env.ts";
import { load, REPO_ROOT, writeWhole } from "./files.ts";
import type { Agent, Box } from "./model.ts";
import { ageMinutes, canonicalJson, sortBy, stamp } from "./text.ts";

/** Finished agents leave the Builders view after 6 hours. */
const DROP_DONE_MIN = 360;
/** A dead worktree with no open PR and nothing done in 24 hours is left out. */
const DROP_IDLE_MIN = 24 * 60;
/** Nothing done in a worktree for this long: stopped, not working. */
const GONE_MIN = 30;
/** The builder's own Session counts as active if it did anything this recently. */
const SESSION_MIN = 10;
/** ...and then its worktrees touched in the last 3 hours count as working. */
const RECENT_MIN = 180;
/** A box whose scan hasn't run for this long has stopped. */
const BOX_GONE_MIN = 30;
const WORKING_NOT = new Set(["done", "idle", "stopped", "waiting", "blocked"]);

/** Where the hooks leave their marks: the Session's heartbeat and each worktree it named. */
export const MARKS = tmpdir();

/** A box's name and the clones to scan; from `KF_BOX` or `~/.kf-box`, else `main`. */
export function boxConfig(env: NodeJS.ProcessEnv = process.env): {
  box: string;
  repos: string[];
} {
  const saved = load<{ box?: string; repos?: string[] }>(join(homedir(), ".kf-box"), {});
  const name = saved.box ?? env.KF_BOX ?? "main";
  return {
    box: /^[a-z0-9][a-z0-9._-]{0,39}$/.test(name) ? name : "main",
    repos: saved.repos ?? [],
  };
}

function git(args: string[], timeout = 10_000): string {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      timeout,
      stdio: ["ignore", "pipe", "ignore"],
      // Inside a git hook, GIT_DIR would point every `git -C` at the pushing repo.
      env: gitEnv(),
    });
  } catch {
    return "";
  }
}

/** The k-factory clones on this box: the one these scripts run from, and any in the home folder. */
export function discoverRepos(roots = [homedir()], own = REPO_ROOT): string[] {
  const found = new Set<string>();
  const common = git([
    "-C",
    own,
    "rev-parse",
    "--path-format=absolute",
    "--git-common-dir",
  ]).trim();
  if (common) found.add(realPath(dirname(common)));
  for (const root of roots) {
    for (const folder of foldersDown(root, 2)) {
      if (!existsSync(join(folder, ".git"))) continue;
      if (!statSync(join(folder, ".git")).isDirectory()) continue;
      const url = git(["-C", folder, "config", "--get", "remote.origin.url"]);
      if (url.includes("k-factory")) found.add(realPath(folder));
    }
  }
  return [...found].sort();
}

function foldersDown(root: string, depth: number): string[] {
  const out = [root];
  if (depth === 0) return out;
  let names: string[];
  try {
    names = readdirSync(root);
  } catch {
    return out;
  }
  for (const name of names.sort()) {
    const path = join(root, name);
    try {
      if (statSync(path).isDirectory()) out.push(...foldersDown(path, depth - 1));
    } catch {
      // gone, or not ours to read
    }
  }
  return out;
}

/** The working folders of every running process: `/proc` on Linux, `lsof` on macOS. */
export function liveCwds(): string[] {
  if (existsSync("/proc/self/cwd")) {
    const out: string[] = [];
    for (const pid of readdirSync("/proc")) {
      if (!/^\d+$/.test(pid) || Number(pid) === process.pid) continue;
      try {
        out.push(readlinkSync(`/proc/${pid}/cwd`));
      } catch {
        // gone, or not ours
      }
    }
    return out;
  }
  try {
    const listed = execFileSync("lsof", ["-a", "-d", "cwd", "-F", "n"], {
      encoding: "utf8",
      timeout: 10_000,
      stdio: ["ignore", "pipe", "ignore"],
    });
    return listed
      .split("\n")
      .filter((line) => line.startsWith("n"))
      .map((line) => line.slice(1));
  } catch {
    return [];
  }
}

/**
 * A path with its symlinks followed, as far as it exists: on a Mac /var is /private/var, and git
 * and lsof need not name a folder the same way.
 */
export function realPath(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    const parent = dirname(path);
    return parent === path ? path : join(realPath(parent), basename(path));
  }
}

function mtime(path: string): number {
  try {
    return statSync(path).mtimeMs / 1000;
  } catch {
    return 0;
  }
}

const seconds = (time: string | null | undefined) => {
  const at = time ? Date.parse(time) : Number.NaN;
  return Number.isNaN(at) ? 0 : at / 1000;
};

/** The mark a hook leaves when a tool call names the worktree `name`. */
export function touchMark(name: string, marks = MARKS): string {
  return join(
    marks,
    `kf-touch-${name.replace(/[^A-Za-z0-9._-]/g, "").slice(0, 60) || "x"}`,
  );
}

interface RoadmapPull {
  n: number;
  state?: string;
  branch?: string | null;
  ci?: string | null;
  updated?: string | null;
  merged?: string | null;
  closed?: string | null;
  issues?: number[];
}

/** Each branch's pull request, from the roadmap: an open one before any other. */
function pullsByBranch(dir: string): Map<string, RoadmapPull> {
  const document = load<{ prs?: Record<string, RoadmapPull> | RoadmapPull[] }>(
    join(dir, "roadmap.json"),
    {},
  );
  const prs = Array.isArray(document.prs)
    ? document.prs
    : Object.values(document.prs ?? {});
  const by = new Map<string, RoadmapPull>();
  const open = (pr?: RoadmapPull) => pr?.state === "open" || pr?.state === "draft";
  for (const pr of sortBy(prs, (each) => [each.n ?? 0])) {
    if (!pr.branch) continue;
    const current = by.get(pr.branch);
    if (current === undefined || !open(current) || open(pr)) by.set(pr.branch, pr);
  }
  return by;
}

/** What the scan needs from outside: the clock, running processes and the hooks' marks. */
export interface ScanWorld {
  now: number;
  cwds: string[];
  /** When the builder's Session last did something on this box, in seconds; 0 if never. */
  sessionAt: number;
}

/**
 * Scans every worktree of `repos` on `box` and writes `state/<box>/.auto/scan.json`; returns the
 * agents found. The main clone sitting on main is not an agent.
 */
export function scanBox(
  dir: string,
  box: string,
  repos: readonly string[],
  world: ScanWorld,
): Record<string, Agent> {
  const prs = pullsByBranch(dir);
  const scanPath = join(dir, "state", box, ".auto", "scan.json");
  const previous = load<{ agents?: Record<string, Agent> }>(scanPath, {}).agents ?? {};
  const agents: Record<string, Agent> = {};
  const names = new Set<string>();
  const leftover: string[] = [];
  const nowIso = stamp(world.now);
  // Each process folder once, symlinks followed, to compare with each worktree's real path.
  const cwds = world.cwds.map(realPath);
  for (const repo of repos) {
    const blocks = git(["-C", repo, "worktree", "list", "--porcelain"])
      .trim()
      .split("\n\n")
      .filter((block) => block.trim());
    blocks.forEach((block, index) => {
      const fields = new Map<string, string>();
      for (const line of block.split("\n")) {
        const space = line.indexOf(" ");
        fields.set(
          space === -1 ? line : line.slice(0, space),
          space === -1 ? "" : line.slice(space + 1),
        );
      }
      const path = fields.get("worktree");
      const branch = (fields.get("branch") ?? "").replace("refs/heads/", "");
      if (!path || !isFolder(path)) return;
      if (index === 0 && ["main", "master", ""].includes(branch)) return;
      let name =
        basename(path.replace(/\/+$/, ""))
          .toLowerCase()
          .replace(/[^a-z0-9._-]/g, "-")
          .slice(0, 40)
          .replace(/^[-.]+|[-.]+$/g, "") || "wt";
      while (names.has(name)) name = `${name}-x`.slice(0, 40);
      names.add(name);
      const gitDir = git(["-C", path, "rev-parse", "--absolute-git-dir"]).trim();
      const status = git(["-C", path, "status", "--porcelain=v1"], 15_000)
        .split("\n")
        .filter((line) => line)
        .slice(0, 300);
      const times = gitDir
        ? ["index", "HEAD", "logs/HEAD"].map((n) => mtime(join(gitDir, n)))
        : [];
      for (const line of status) {
        const file = (line.slice(3).split(" -> ").pop() ?? "").replace(/^"|"$/g, "");
        times.push(mtime(join(path, file)));
      }
      times.push(mtime(touchMark(basename(path.replace(/\/+$/, "")))));
      const nonZero = times.filter((t) => t);
      let last = nonZero.length ? Math.max(...nonZero) : mtime(path);
      const created = gitDir && index ? mtime(join(gitDir, "commondir")) : 0;
      const base = ["origin/main", "main", "origin/master"].find((ref) =>
        git(["-C", path, "rev-parse", "-q", "--verify", ref]),
      );
      const ahead = base
        ? Number(git(["-C", path, "rev-list", "--count", `${base}..HEAD`]).trim() || 0)
        : 0;
      const real = realPath(path).replace(/\/+$/, "");
      const alive = cwds.some((cwd) => cwd === real || cwd.startsWith(`${real}/`));
      const pr = branch ? prs.get(branch) : undefined;
      if (pr && (pr.state === "open" || pr.state === "draft")) {
        // Pushes, reviews and running CI are work too.
        last = Math.max(
          last,
          seconds(pr.updated),
          pr.ci === "running" ? world.now / 1000 : 0,
        );
      }
      const number = /(\d{1,5})/.exec(branch);
      let issue: number | undefined = number ? Number(number[1]) : undefined;
      if (!issue && pr?.issues?.length) issue = pr.issues[0];
      let stage: string;
      let since: string | null = null;
      let note: string | null = null;
      if (pr?.state === "merged") {
        stage = "done";
        since = pr.merged ?? pr.closed ?? null;
        note = `PR #${pr.n} merged; worktree still on disk`;
      } else if (pr?.state === "closed") {
        stage = "done";
        since = pr.closed ?? null;
        note = `PR #${pr.n} closed without merging; worktree still on disk`;
      } else if (pr) {
        stage =
          ({ red: "fix-ci", running: "ci", green: "merge" } as Record<string, string>)[
            pr.ci ?? ""
          ] ?? "pr";
      } else if (ahead || status.length) {
        stage = "implement";
      } else {
        stage = "idle";
        note = "worktree made, no changes yet";
      }
      const facts = ahead ? [`${ahead} commit${ahead !== 1 ? "s" : ""} ahead`] : [];
      if (status.length)
        facts.push(`${status.length} file${status.length !== 1 ? "s" : ""} changed`);
      const before = previous[name] ?? {};
      const stageSince =
        since ??
        (before.stage === stage && before.branch === branch
          ? (before.stageSince as string | undefined)
          : undefined) ??
        nowIso;
      const lastIso = stamp(last * 1000);
      if (
        (stage === "done" && ageMinutes(stageSince, world.now) > DROP_DONE_MIN) ||
        (!alive && !pr && ageMinutes(lastIso, world.now) > DROP_IDLE_MIN)
      ) {
        leftover.push(name); // finished or abandoned long ago, but still on disk
        return;
      }
      const agent: Agent = {
        box,
        agent: name,
        source: "scan",
        stage,
        stageSince,
        started: created
          ? stamp(created * 1000)
          : ((before.started as string | undefined) ?? lastIso),
        updated: lastIso,
        lastActivity: lastIso,
        alive,
        branch: branch || undefined,
        worktree: path,
        note: [note, facts.join(", ")].filter((x) => x).join("; ") || undefined,
        issue,
        pr: pr?.n,
      };
      agents[name] = Object.fromEntries(
        Object.entries(agent).filter(
          ([, value]) => value !== undefined && value !== null,
        ),
      );
    });
  }
  writeWhole(
    scanPath,
    `${canonicalJson({
      scannedAt: nowIso,
      sessionAt: world.sessionAt ? stamp(world.sessionAt * 1000) : null,
      repos,
      agents,
      leftover: [...leftover].sort(),
    })}\n`,
  );
  return agents;
}

function isFolder(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Decides an agent's stage from facts, not from what it last said: a merged or closed PR or a
 * closed issue means done; no live process and nothing done for 30 minutes, or a stopped box,
 * means stopped, unless the builder is active on the box and the worktree moved in 3 hours.
 */
export function settle(
  agent: Agent,
  prs: Record<string, { state?: string }>,
  items: Record<string, { state?: string }>,
  boxGone: boolean,
  sessionActive: boolean,
  now: number,
): Agent {
  const a = { ...agent };
  const pr = a.pr ? prs[String(a.pr)] : undefined;
  const item = a.issue ? items[String(a.issue)] : undefined;
  if (a.stage !== "done") {
    if (pr && (pr.state === "merged" || pr.state === "closed")) {
      Object.assign(a, { was: a.stage, stage: "done", why: `PR #${a.pr} ${pr.state}` });
    } else if (item?.state === "closed" && pr?.state !== "open") {
      Object.assign(a, { was: a.stage, stage: "done", why: `issue #${a.issue} closed` });
    }
  }
  if (!["done", "stopped", "idle"].includes(String(a.stage))) {
    const last = latest([String(a.lastActivity ?? ""), String(a.updated ?? "")]);
    if (boxGone) {
      Object.assign(a, { was: a.stage, stage: "stopped", why: "its box stopped" });
    } else if (
      a.alive !== true &&
      ageMinutes(last, now) > GONE_MIN &&
      !["waiting", "blocked"].includes(String(a.stage))
    ) {
      if (sessionActive && ageMinutes(last, now) <= RECENT_MIN && a.stage !== "idle") {
        a.via =
          "the builder is active on this box and this worktree was touched in the last 3 hours";
      } else {
        Object.assign(a, {
          was: a.stage,
          stage: "stopped",
          why: sessionActive
            ? `nothing touched it for ${RECENT_MIN / 60}+ hours`
            : `nothing touched it for ${GONE_MIN}+ minutes and the builder is quiet on this box`,
        });
      }
    }
  }
  return a;
}

/** The latest of timestamps in GitHub's form, which sort as text; "" for none. */
const latest = (times: string[]) => [...times].sort().pop() ?? "";

const worktreeName = (path: unknown) => basename(String(path).replace(/\/+$/, ""));

/**
 * `builders.json`: per box, the agents' reports, the worktree scan and the subagents the hooks
 * saw, merged and settled. Rewritten only when what it holds changed.
 */
export function rebuild(dir: string, now: number): Box[] {
  const roadmap = load<{
    prs?: Record<string, { state?: string }>;
    items?: Record<string, { state?: string }>;
  }>(join(dir, "roadmap.json"), {});
  const prs = roadmap.prs ?? {};
  const items = roadmap.items ?? {};
  const stateDir = join(dir, "state");
  const boxes: Box[] = [];
  const boxNames = isFolder(stateDir)
    ? readdirSync(stateDir)
        .filter((name) => isFolder(join(stateDir, name)))
        .sort()
    : [];
  for (const box of boxNames) {
    const boxDir = join(stateDir, box);
    let out: Agent[] = [];
    for (const file of readdirSync(boxDir)
      .filter((name) => name.endsWith(".json"))
      .sort()) {
      const report = load<Agent | null>(join(boxDir, file), null);
      if (!report || typeof report !== "object" || Array.isArray(report)) continue;
      if (report.stage === "done" && ageMinutes(report.updated, now) > DROP_DONE_MIN)
        continue;
      report.source ??= "report";
      out.push(report);
    }
    const auto = join(boxDir, ".auto");
    const scanFile = load<{
      agents?: Record<string, Agent>;
      scannedAt?: string;
      sessionAt?: string;
      leftover?: string[];
    }>(join(auto, "scan.json"), {});
    const hooksFile = load<{ agents?: Record<string, Agent>; at?: string }>(
      join(auto, "hooks.json"),
      {},
    );
    const scan = scanFile.agents ?? {};
    const hooks = hooksFile.agents ?? {};
    const match = (x: Agent): Agent | undefined =>
      out.find((r) => {
        if (r.stage === "done" && x.stage !== "done") return false;
        if (x.branch && r.branch === x.branch) return true;
        if (
          x.worktree &&
          r.worktree &&
          worktreeName(r.worktree) === worktreeName(x.worktree)
        )
          return true;
        return Boolean(x.issue && r.issue === x.issue);
      });
    for (const name of Object.keys(scan).sort()) {
      const s = scan[name] as Agent;
      const r = match(s);
      if (r === undefined) {
        out.push(s);
        continue;
      }
      if (r.source === "report" && ageMinutes(r.updated, now) < 180) {
        for (const key of ["branch", "worktree", "pr", "issue"]) r[key] ??= s[key];
        r.lastActivity = s.lastActivity;
        r.alive = s.alive;
        if (
          String(s.lastActivity ?? "") > String(r.updated ?? "") &&
          !["waiting", "blocked", "done"].includes(String(r.stage))
        ) {
          r.updated = s.lastActivity as string;
        }
      } else {
        // An old or automatic entry: the fresh scan wins.
        out[out.indexOf(r)] = r.description ? { ...s, description: r.description } : s;
      }
    }
    for (const id of Object.keys(hooks).sort()) {
      const h = hooks[id] as Agent;
      if (h.stage === "done" && ageMinutes(h.updated, now) > 60) continue;
      if (h.stage !== "done" && ageMinutes(h.updated, now) > 180) continue; // never finished: gone
      const r = match(h);
      if (r === undefined) {
        const { id: _id, ...rest } = h;
        out.push(rest);
      } else {
        r.description ??= h.description;
        if (
          String(h.updated ?? "") > String(r.updated ?? "") &&
          !["waiting", "blocked", "done"].includes(String(r.stage))
        ) {
          r.updated = h.updated;
        }
      }
    }
    for (const a of out) if (a.description && !a.note) a.note = a.description;
    const boxGone =
      ageMinutes(scanFile.scannedAt, now) > BOX_GONE_MIN &&
      out.every((a) => ageMinutes(a.updated, now) > BOX_GONE_MIN);
    // Any of its worktrees moving means the builder is at work.
    const busy = latest(
      out
        .filter((a) => !["done", "idle"].includes(String(a.stage)))
        .map((a) => String(a.lastActivity ?? "")),
    );
    const sessionAt =
      latest([scanFile.sessionAt ?? "", hooksFile.at ?? "", busy]) || null;
    out = out.map((a) =>
      Object.fromEntries(
        Object.entries(
          settle(a, prs, items, boxGone, ageMinutes(sessionAt, now) <= SESSION_MIN, now),
        ).filter(([, value]) => value !== undefined && value !== null),
      ),
    );
    out = sortBy(out, (a) => [
      ({ done: 3, stopped: 2, idle: 1 } as Record<string, number>)[String(a.stage)] ?? 0,
      String(a.agent ?? ""),
      String(a.worktree ?? ""),
    ]);
    if (out.length || isFolder(auto)) {
      const entry: Record<string, unknown> = {
        box,
        agents: out,
        stopped: boxGone || undefined,
        sessionAt: sessionAt ?? undefined,
        working: out.filter((a) => !WORKING_NOT.has(String(a.stage))).length,
        scannedAt: scanFile.scannedAt,
        leftover: scanFile.leftover?.length ? scanFile.leftover : undefined,
        hooksAt: hooksFile.at,
      };
      boxes.push(
        Object.fromEntries(
          Object.entries(entry).filter(([, value]) => value !== undefined),
        ) as Box,
      );
    }
  }
  const sorted = sortBy(boxes, (b) => [b.box !== "main", b.box]);
  const path = join(dir, "builders.json");
  const current = load<{ builders?: Box[] }>(path, {});
  if (
    canonicalJson({ builders: current.builders ?? null }) !==
    canonicalJson({ builders: sorted })
  ) {
    writeWhole(path, canonicalJson({ builtAt: stamp(now), builders: sorted }));
  }
  return sorted;
}

/** When the builder's Session last did something on this box: the hooks' heartbeat mark. */
export function sessionAt(): number {
  return mtime(join(MARKS, "kf-session"));
}
