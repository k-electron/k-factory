/**
 * The Claude Code hooks that feed the dashboard's Builders view (ticket 578), a port of the
 * shared folder's `kfhook.py hook`. Installed in `~/.claude/settings.json` by
 * `pnpm roadmap install`, they run `pnpm roadmap hook` on subagent launches and finishes, every
 * tool call and session start. A hook never blocks a tool: it exits 0 within its 5 s timeout.
 *
 * Each call records, in the box's `state/<box>/.auto/hooks.json`, every subagent it saw (its
 * description, issue, stage, start and finish), touches `kf-session` (the builder is working)
 * and the mark of any worktree the call names, and says whether to scan at once (a push, a PR or
 * merge call, a subagent finishing).
 */
import { createHash } from "node:crypto";
import { mkdirSync, rmdirSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { shellQuote } from "../recover-lib.ts";
import { touchMark } from "./builders.ts";
import { load, writeWhole } from "./files.ts";
import type { Agent } from "./model.ts";
import { stamp } from "./text.ts";

/** Hooks start at most one scan this often; a push or PR call starts one at once. */
export const TICK_EVERY_S = 20;

/** The events the hooks listen to, each with its tool matcher where it has one. */
const EVENTS: [string, string | undefined][] = [
  ["PreToolUse", "Task|Agent"],
  ["PostToolUse", "*"],
  ["SubagentStart", undefined],
  ["SubagentStop", undefined],
  ["SessionStart", undefined],
];

interface HookEntry {
  type: string;
  command?: string;
  timeout?: number;
}
interface HookGroup {
  matcher?: string;
  hooks?: HookEntry[];
}
export interface Settings {
  hooks?: Record<string, HookGroup[]>;
  [key: string]: unknown;
}

/** The hook's command: the repo's script, run by the repo's own Node, its output dropped. */
export function hookCommand(node: string, repo: string): string {
  return `${shellQuote(node)} ${shellQuote(join(repo, "scripts", "roadmap", "cli.ts"))} hook >/dev/null 2>&1 || true`;
}

/** The dashboard's hooks: these, and the shared folder's `kfhook.py` they replace. */
function isOurs(group: HookGroup): boolean {
  return (group.hooks ?? []).some((hook) =>
    /scripts\/roadmap\/cli\.ts'? hook|kfhook\.py/.test(String(hook.command ?? "")),
  );
}

/** `settings` without the dashboard's hooks; an event left with none goes, and so does `hooks`. */
export function withoutHooks(settings: Settings): Settings {
  const out: Settings = { ...settings };
  const hooks: Record<string, HookGroup[]> = {};
  for (const [event, groups] of Object.entries(settings.hooks ?? {})) {
    const kept = groups.filter((group) => !isOurs(group));
    if (kept.length) hooks[event] = kept;
  }
  if (Object.keys(hooks).length) out.hooks = hooks;
  else delete out.hooks;
  return out;
}

/** `settings` with the dashboard's hooks, after everything else already there. */
export function withHooks(settings: Settings, command: string): Settings {
  const out = withoutHooks(settings);
  const hooks = { ...(out.hooks ?? {}) };
  for (const [event, matcher] of EVENTS) {
    const group: HookGroup = matcher
      ? { matcher, hooks: [{ type: "command", command, timeout: 5 }] }
      : { hooks: [{ type: "command", command, timeout: 5 }] };
    hooks[event] = [...(hooks[event] ?? []), group];
  }
  return { ...out, hooks };
}

const STAGE_WORDS: [string, RegExp][] = [
  ["implement", /\bimplement/],
  ["fix-ci", /\b(ci|red|failing|flak)/],
  ["grill", /\bgrill/],
  ["spec", /\bspec\b|\bprd\b/],
  ["tickets", /\btickets?\b|to-issues/],
  ["wayfinder", /wayfinder|\bmap\b/],
  ["research", /research/],
  ["prototype", /prototyp/],
  ["diagnose", /diagnos|debug/],
  ["triage", /triage/],
  ["review", /review/],
  ["retro", /\bretro/],
  ["docs", /\bdocs?\b|readme|guide/],
  ["demo", /\bdemo|vlog/],
];

/** The issue a text names: `#123`, or `issue 123` / `ticket-123`. */
export function issueFrom(text: string): number | null {
  const match =
    /(?:^|[^\w])#(\d{1,5})\b/.exec(text) ??
    /\b(?:issue|ticket)[\s-]*(\d{1,5})\b/i.exec(text);
  return match?.[1] ? Number(match[1]) : null;
}

/** The stage a subagent's description reads as, the first that matches. */
export function stageFrom(text: string, fallback = "implement"): string {
  const lower = text.toLowerCase();
  return STAGE_WORDS.find(([, words]) => words.test(lower))?.[0] ?? fallback;
}

/** What Claude Code sends a hook on stdin, as far as the dashboard reads it. */
export interface HookEvent {
  hook_event_name?: string;
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  tool_use_id?: string;
  tool_response?: unknown;
  agent_id?: string;
  agent_type?: string;
  cwd?: string;
}

interface Context {
  dir: string;
  box: string;
  now: number;
  /** Where the session and worktree marks live: the temporary folder. */
  marks: string;
}

function touch(path: string, now: number): void {
  try {
    utimesSync(path, now / 1000, now / 1000);
  } catch {
    writeFileSync(path, "");
  }
}

function mtimeOf(path: string): number {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return 0;
  }
}

/** Runs `work` holding the box's hooks lock, waiting up to a second for it. */
function withLock(marks: string, now: number, work: () => void): void {
  const lock = join(marks, "kf-hooks.lock");
  for (let tries = 0; tries < 50; tries++) {
    try {
      mkdirSync(lock);
      try {
        work();
      } finally {
        rmdirSync(lock);
      }
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      // A lock older than 10 s was left by a hook that was killed.
      if (now - mtimeOf(lock) > 10_000) rmdirSync(lock);
      else Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    }
  }
}

const slug = (text: string, length: number) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, length);

/** Records one hook call; says whether the box should be scanned at once. */
export function recordHook(event: HookEvent, ctx: Context): { urgent: boolean } {
  const name = event.hook_event_name ?? "";
  if (!name) return { urgent: false };
  const tool = event.tool_name ?? "";
  const input = event.tool_input ?? {};
  const at = stamp(ctx.now);
  const auto = join(ctx.dir, "state", ctx.box, ".auto");
  const hooksPath = join(auto, "hooks.json");

  // The session is working, and so is any worktree this call names or runs in.
  touch(join(ctx.marks, "kf-session"), ctx.now);
  const text = `${event.cwd ?? ""} ${JSON.stringify(input).slice(0, 20_000)}`;
  const scanned = load<{ agents?: Record<string, Agent> }>(join(auto, "scan.json"), {});
  for (const agent of Object.values(scanned.agents ?? {})) {
    const worktree = String(agent.worktree ?? "").replace(/\/+$/, "");
    if (
      worktree &&
      (text.includes(`${worktree}/`) ||
        text.includes(`${worktree}"`) ||
        text.includes(`${worktree} `) ||
        text.startsWith(worktree))
    ) {
      touch(touchMark(basename(worktree), ctx.marks), ctx.now);
    }
  }

  const edit = (change: (agents: Record<string, Agent>) => boolean) =>
    withLock(ctx.marks, ctx.now, () => {
      const file = load<{ agents: Record<string, Agent>; at?: string }>(hooksPath, {
        agents: {},
      });
      if (change(file.agents)) {
        file.at = at;
        writeWhole(hooksPath, JSON.stringify(file, null, 1));
      }
    });

  if (
    (tool === "Task" || tool === "Agent") &&
    (name === "PreToolUse" || name === "PostToolUse")
  ) {
    const description = String(input.description ?? "").slice(0, 160);
    const prompt = String(input.prompt ?? "");
    const id =
      event.tool_use_id ||
      createHash("sha1")
        .update(description + prompt.slice(0, 400))
        .digest("hex")
        .slice(0, 12);
    edit((agents) => {
      const agent: Agent = agents[id] ?? {
        id,
        box: ctx.box,
        started: at,
        source: "hook",
        agent: `sub-${slug(description, 30) || id.slice(-6)}`,
      };
      if (description) agent.description = description;
      const issue = issueFrom(description) ?? issueFrom(prompt.slice(0, 2000));
      if (issue) agent.issue = issue;
      agent.stage ??= stageFrom(`${description} ${prompt.slice(0, 600)}`);
      agent.stageSince ??= agent.started;
      const background = Boolean(input.run_in_background);
      if (name === "PostToolUse" && !background) {
        agent.stage = "done";
        agent.stageSince = at;
      }
      if (name === "PostToolUse" && background) {
        const response = JSON.stringify(event.tool_response ?? "").slice(0, 4000);
        const found = /"?agent_?[iI]d"?\s*[:=]\s*"?([A-Za-z0-9_-]{4,})/.exec(response);
        if (found?.[1]) agent.agentId = found[1];
      }
      agent.updated = at;
      agents[id] = agent;
      return true;
    });
    return { urgent: true };
  }

  if (name === "SubagentStart" || name === "SubagentStop" || event.agent_id) {
    const agentId = String(event.agent_id ?? "");
    if (!agentId) return { urgent: false };
    // A subagent's own tool calls beat at most every 30 s; its finish always counts.
    const beat = join(
      ctx.marks,
      `kf-beat-${agentId.replace(/[^A-Za-z0-9]/g, "").slice(0, 40) || "x"}`,
    );
    if (name !== "SubagentStop" && ctx.now - mtimeOf(beat) < 30_000)
      return { urgent: false };
    touch(beat, ctx.now);
    edit((agents) => {
      let hit = Object.values(agents).filter((agent) => agent.agentId === agentId);
      if (!hit.length && name === "SubagentStart") {
        const started: Agent = {
          id: agentId,
          agentId,
          box: ctx.box,
          source: "hook",
          started: at,
          stageSince: at,
          agent: `sub-${slug(String(event.agent_type ?? "agent"), 20)}-${agentId.slice(-4).toLowerCase()}`,
          stage: "implement",
        };
        agents[agentId] = started;
        hit = [started];
      }
      for (const agent of hit) {
        agent.updated = at;
        if (name === "SubagentStop") {
          agent.stage = "done";
          agent.stageSince = at;
        }
        if (event.cwd?.includes("/wt/")) agent.worktree = event.cwd;
      }
      return hit.length > 0;
    });
    return { urgent: name === "SubagentStop" };
  }

  if (tool === "Bash" && name === "PostToolUse") {
    const command = String(input.command ?? "");
    return {
      urgent: /git\s+push|\/pulls\b|\/merge\b|gh\s+pr\s|worktree\s+(add|remove)/.test(
        command,
      ),
    };
  }
  return { urgent: false };
}
