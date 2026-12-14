/**
 * The dashboard running by itself (ticket 578). On the Owner's Mac: two LaunchAgents, as the app
 * has, one running `pnpm roadmap tick` every minute and one serving the page, both back after a
 * reboot, with the page published on the tailnet. On a build box (Linux, no launchd): a watcher
 * that ticks every minute, restarted by the hooks when a box recycles. `pnpm roadmap install`
 * sets either up with the hooks; `pnpm roadmap uninstall`, and `k-factory uninstall` on the Mac,
 * take all of it away again, data included: it is only a copy of what GitHub and the worktrees
 * say, rebuilt on the next tick.
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { buildLaunchAgentPlist, resolveTailscaleCli } from "../install-lib.ts";
import { findOwnEntries, readServeConfig, serveOffArgs } from "../tailscale-serve.ts";
import { load, REPO_ROOT, writeWhole } from "./files.ts";
import { hookCommand, type Settings, withHooks, withoutHooks } from "./hooks.ts";
import { publishArgs, publishPlan, ROADMAP_HTTPS_PORT, ROADMAP_PORT } from "./serve.ts";

export const REFRESH_LABEL = "com.k-factory.roadmap-refresh";
export const SERVE_LABEL = "com.k-factory.roadmap-serve";
/** How often the refresh runs; it reads GitHub again when the last read is 2 minutes old. */
export const REFRESH_EVERY_S = 60;

/** Where the dashboard keeps its data and log on a Mac: beside the app's, not in the repo. */
export function macPlaces(home: string): { dataDir: string; logPath: string } {
  return {
    dataDir: join(home, "Library", "Application Support", "k-factory", "roadmap"),
    logPath: join(home, "Library", "Logs", "k-factory", "roadmap.log"),
  };
}

/** The two LaunchAgents, run by `node` from the clone `repo`. */
export function dashboardAgents(options: {
  repo: string;
  node: string;
  home: string;
  path: string;
}): { label: string; path: string; plist: string }[] {
  const { dataDir, logPath } = macPlaces(options.home);
  const cli = join(options.repo, "scripts", "roadmap", "cli.ts");
  const env = { KF_ROADMAP_DIR: dataDir, PATH: options.path, HOME: options.home };
  const agent = (label: string, command: string, startInterval?: number) => ({
    label,
    path: join(options.home, "Library", "LaunchAgents", `${label}.plist`),
    plist: buildLaunchAgentPlist({
      label,
      programArguments: [options.node, cli, command],
      workingDirectory: options.repo,
      logPath,
      env,
      ...(startInterval === undefined ? {} : { startInterval }),
    }),
  });
  return [agent(REFRESH_LABEL, "tick", REFRESH_EVERY_S), agent(SERVE_LABEL, "serve")];
}

const SETTINGS = () => join(homedir(), ".claude", "settings.json");
const BOX_FILE = () => join(homedir(), ".kf-box");
const WATCH_PID = () => join(tmpdir(), "kf-roadmap-watch.pid");
const domain = () => `gui/${process.getuid?.() ?? 0}`;

/** Rewrites Claude Code's settings with `change`, after keeping a copy beside them. */
function editSettings(change: (settings: Settings) => Settings): string {
  const path = SETTINGS();
  const before = existsSync(path) ? readFileSync(path, "utf8") : null;
  const current = before ? (JSON.parse(before) as Settings) : {};
  const next = change(current);
  if (JSON.stringify(next) === JSON.stringify(current)) return "unchanged";
  if (before !== null && Object.keys(next).length > 0) {
    let backup = `${path}.bak-kf-${Date.now()}`;
    while (existsSync(backup)) backup += "-1";
    writeFileSync(backup, before);
  }
  // Settings left with nothing in them were the dashboard's alone: install wrote the file.
  if (Object.keys(next).length === 0) rmSync(path);
  else writeWhole(path, `${JSON.stringify(next, null, 2)}\n`);
  return before === null ? "written" : "changed (a copy of the old file is beside it)";
}

/**
 * Whether the build box's watcher runs; true when it does. The pid file's process must still be
 * `roadmap watch`: after a reboot its pid may belong to something else, which uninstall would kill.
 */
export function watcherRunning(): boolean {
  try {
    const pid = Number(readFileSync(WATCH_PID(), "utf8").trim());
    process.kill(pid, 0);
    const cmdline = `/proc/${pid}/cmdline`;
    if (!existsSync(cmdline)) return true;
    const args = readFileSync(cmdline, "utf8").split("\0");
    return args.some((arg) => arg.endsWith("roadmap/cli.ts")) && args.includes("watch");
  } catch {
    return false;
  }
}

/** Starts the build box's watcher, detached, unless it runs already; true when it started it. */
export function ensureWatcher(): boolean {
  if (process.platform === "darwin" || watcherRunning()) return false;
  const child = spawn(
    process.execPath,
    [join(REPO_ROOT, "scripts", "roadmap", "cli.ts"), "watch"],
    {
      detached: true,
      stdio: "ignore",
    },
  );
  child.unref();
  return true;
}

/** Records the watcher's pid, or says another one already runs. */
export function claimWatcher(): boolean {
  if (watcherRunning()) return false;
  writeWhole(WATCH_PID(), String(process.pid));
  return true;
}

/** Sets the dashboard up on this machine; prints each step. */
export function installDashboard(options: { box: string; hooks: boolean }): void {
  // A box that writes somewhere else keeps that, for the hooks and the watcher (not on a Mac,
  // whose agents name their own folder).
  const given = process.env.KF_ROADMAP_DIR;
  const dir = process.platform === "darwin" || !given ? undefined : resolve(given);
  writeWhole(
    BOX_FILE(),
    `${JSON.stringify({ box: options.box, ...(dir ? { dir } : {}) }, null, 1)}\n`,
  );
  console.log(
    `box name: ${options.box} (saved in ~/.kf-box)${dir ? `, data in ${dir}` : ""}`,
  );
  if (options.hooks) {
    const done = editSettings((s) =>
      withHooks(s, hookCommand(process.execPath, REPO_ROOT)),
    );
    console.log(
      `Claude Code hooks: ~/.claude/settings.json ${done}; they load with the next session`,
    );
  }
  if (process.platform !== "darwin") {
    console.log(
      ensureWatcher()
        ? "watcher started: it ticks every minute"
        : "watcher already running",
    );
    return;
  }
  const agents = dashboardAgents({
    repo: REPO_ROOT,
    node: process.execPath,
    home: homedir(),
    path: process.env.PATH ?? "/usr/bin:/bin",
  });
  mkdirSync(dirname(macPlaces(homedir()).logPath), { recursive: true });
  for (const agent of agents) {
    spawnSync("launchctl", ["bootout", `${domain()}/${agent.label}`], {
      stdio: "ignore",
    });
    writeWhole(agent.path, agent.plist);
    execFileSync("launchctl", ["bootstrap", domain(), agent.path]);
  }
  console.log(
    `LaunchAgents loaded: the page on http://127.0.0.1:${ROADMAP_PORT}/, refreshed every minute`,
  );
  const tailscale = resolveTailscaleCli((process.env.PATH ?? "").split(":"));
  if (!tailscale) {
    console.log("tailscale isn't installed: the dashboard stays on this Mac only");
    return;
  }
  const plan = publishPlan(readServeConfig(tailscale));
  if (plan === "taken") {
    console.log(
      `something else is on your tailnet's port ${ROADMAP_HTTPS_PORT}; left alone, so the dashboard isn't published`,
    );
    return;
  }
  if (plan === "publish") execFileSync(tailscale, publishArgs(), { stdio: "inherit" });
  console.log(
    `published on your tailnet: port ${ROADMAP_HTTPS_PORT} of this Mac's tailnet name`,
  );
}

/**
 * Takes the dashboard off this machine: hooks, agents or watcher, publishing, and the data in its
 * own folders (this clone's `.data/roadmap`, the Mac's). A folder `KF_ROADMAP_DIR` names is left
 * alone: it may be shared with other boxes.
 */
export function removeDashboard(options: { quiet?: boolean } = {}): void {
  const say = (line: string) => options.quiet || console.log(line);
  if (existsSync(SETTINGS())) {
    try {
      const done = editSettings(withoutHooks);
      if (done !== "unchanged")
        say("Claude Code hooks removed from ~/.claude/settings.json");
    } catch {
      say("~/.claude/settings.json can't be read, so its hooks were left as they are");
    }
  }
  if (watcherRunning()) {
    try {
      process.kill(Number(readFileSync(WATCH_PID(), "utf8").trim()));
      say("watcher stopped");
    } catch {
      // already gone
    }
  }
  rmSync(WATCH_PID(), { force: true });
  if (process.platform === "darwin") {
    for (const label of [REFRESH_LABEL, SERVE_LABEL]) {
      spawnSync("launchctl", ["bootout", `${domain()}/${label}`], { stdio: "ignore" });
      const plist = join(homedir(), "Library", "LaunchAgents", `${label}.plist`);
      if (existsSync(plist)) {
        rmSync(plist);
        say(`removed the LaunchAgent ${label}`);
      }
    }
    const tailscale = resolveTailscaleCli((process.env.PATH ?? "").split(":"));
    if (tailscale) {
      for (const entry of findOwnEntries(readServeConfig(tailscale), ROADMAP_PORT)) {
        execFileSync(tailscale, serveOffArgs(entry), { stdio: "ignore" });
        say(`stopped publishing the dashboard on port ${entry.port}`);
      }
    }
    rmSync(macPlaces(homedir()).logPath, { force: true });
  }
  for (const dir of [join(REPO_ROOT, ".data", "roadmap"), macPlaces(homedir()).dataDir]) {
    if (existsSync(dir)) {
      rmSync(dir, { recursive: true, force: true });
      say(`deleted the dashboard's data in ${dir}`);
    }
  }
  const saved = load<{ box?: string; dir?: string }>(BOX_FILE(), {});
  if (saved.dir) say(`left the data in ${saved.dir}: other boxes may share it`);
  if (saved.box !== undefined) rmSync(BOX_FILE(), { force: true });
}
