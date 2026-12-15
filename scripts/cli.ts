// The `k-factory` command (scripts/k-factory runs it with this checkout's own Node):
//
//   k-factory install [--dry-run] [--login <login>] [--https-port <n>]
//                     [--preview-https-port <n>] [--force]
//   k-factory update  []
//   k-factory status
//   k-factory uninstall [--purge]
//   k-factory recover [save <idea id>]
//
// The checkout this runs from is the installed app (docs/setup.md): `install` builds it in
// place, loads two LaunchAgents (the server, and an hourly update) and publishes the server
// on the tailnet with `tailscale serve`, with its Preview beside it (ticket 654). Nothing else
// on the Mac changes (PRINCIPLES.md 10).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { DEFAULT_PREVIEW_HTTPS_PORT, loadConfig } from "../src/server/config.ts";
import { newestSnapshot, putBack, schemaOf } from "../src/server/snapshots.ts";
import { markStep, recordUpdate, UPDATE_LOCK } from "../src/server/version.ts";
import type { UpdateRecord } from "../src/shared/api.ts";
import {
  buildLaunchAgentPlist,
  claudeCodeOnHost,
  findPrerequisites,
  leftToDelete,
  type Prerequisite,
  parseTailscaleStatus,
  resolveTailscaleCli,
  SERVER_LABEL,
  testEnv,
  UPDATE_INTERVAL_SECONDS,
  UPDATE_LABEL,
} from "./install-lib.ts";
import { recoveryReport, rescueIdea, shellQuote } from "./recover-lib.ts";
import {
  DEFAULT_HTTPS_PORT,
  findOwnEntries,
  portUse,
  readServeConfig,
  serveOffArgs,
  servePublishArgs,
  serveUrl,
} from "./tailscale-serve.ts";
import { runUpdate } from "./update-lib.ts";

const appDir = resolve(import.meta.dirname, "..");
const runtimeBin = join(appDir, ".runtime", "bin");
// Explicit env: never pick up a K_FACTORY_* override from the shell.
const config = loadConfig({ K_FACTORY_INSTANCE: "installed" });
const logDir = join(homedir(), "Library", "Logs", "k-factory");
const agentsDir = join(homedir(), "Library", "LaunchAgents");
const plistOf = (label: string) => join(agentsDir, `${label}.plist`);
const domain = `gui/${process.getuid?.() ?? 501}`;
const pathDirs = (process.env.PATH ?? "").split(delimiter).filter(Boolean);

function fail(message: string): never {
  console.error(`k-factory: ${message}`);
  process.exit(1);
}

/** What `claude --version` prints on the Host, or null when it can't run. */
function claudeVersionOutput(claude: string): string | null {
  const ran = spawnSync(claude, ["--version"], { encoding: "utf8", timeout: 30_000 });
  return ran.status === 0 ? ran.stdout : null;
}

/** The Host's Claude Code on PATH beside the pinned one (ADR 0053), or null when there's none. */
function claudeCodeOnPath(): { path: string; line: string } | null {
  const path = findPrerequisites(pathDirs).found.claude;
  return path ? { path, line: claudeCodeOnHost(claudeVersionOutput(path)) } : null;
}

function succeeds(command: string, args: string[]): boolean {
  return spawnSync(command, args, { stdio: "ignore" }).status === 0;
}

function loaded(label: string): boolean {
  return succeeds("launchctl", ["print", `${domain}/${label}`]);
}

/** Runs a step of the build with this checkout's own Node and pnpm first on PATH. */
function run(
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv = process.env,
): void {
  execFileSync(command, args, {
    cwd: appDir,
    stdio: "inherit",
    env: { ...env, PATH: `${runtimeBin}${delimiter}${process.env.PATH ?? ""}` },
  });
}

function git(args: string[]): string {
  return execFileSync("git", args, { cwd: appDir, encoding: "utf8" }).trim();
}

/**
 * Bootstraps the toolchain, installs dependencies and builds. `test` also runs the tests. The
 * Host never runs OSV-Scanner (a development checkout's `pnpm ci:local` does), so it keeps none
 * (ticket 508).
 */
function build(test: boolean): void {
  run("sh", ["scripts/bootstrap.sh", "--no-osv-scanner"]);
  run(join(runtimeBin, "pnpm"), ["install", "--frozen-lockfile"]);
  run(join(runtimeBin, "node"), ["scripts/fix-node-pty.mjs"]);
  run(join(runtimeBin, "pnpm"), ["build"]);
  if (test) {
    const env = testEnv(appDir, process.env);
    mkdirSync(env.HOME as string, { recursive: true });
    run(join(runtimeBin, "pnpm"), ["test"], env);
  }
}

/** Whether `check` passes within about `seconds` (20 unless given). */
async function answersWithin(
  check: () => Promise<boolean>,
  seconds = 20,
): Promise<boolean> {
  for (let attempt = 0; attempt < seconds * 2; attempt++) {
    if (await check()) return true;
    await new Promise((done) => setTimeout(done, 500));
  }
  return false;
}

async function waitFor(what: string, check: () => Promise<boolean>): Promise<void> {
  if (!(await answersWithin(check))) fail(`timed out waiting for ${what}`);
}

/** Up and guarded: without a Tailscale-User-Login header the server answers 403. */
async function serverAnswers(): Promise<boolean> {
  try {
    return (await fetch(`http://127.0.0.1:${config.port}/api/state`)).status === 403;
  } catch {
    return false;
  }
}

function bootout(label: string): void {
  if (loaded(label)) succeeds("launchctl", ["bootout", `${domain}/${label}`]);
}

// --- install ---

async function install(argv: string[]): Promise<void> {
  const { values: flags } = parseArgs({
    args: argv,
    options: {
      "dry-run": { type: "boolean", default: false },
      login: { type: "string" },
      "https-port": { type: "string", default: String(DEFAULT_HTTPS_PORT) },
      "preview-https-port": {
        type: "string",
        default: String(DEFAULT_PREVIEW_HTTPS_PORT),
      },
      force: { type: "boolean", default: false },
    },
  });
  const dryRun = flags["dry-run"];
  const httpsPort = Number(flags["https-port"]);
  const previewHttpsPort = Number(flags["preview-https-port"]);
  for (const [flag, port] of [
    ["--https-port", httpsPort],
    ["--preview-https-port", previewHttpsPort],
  ] as const) {
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      fail(`${flag} needs a port number from 1 to 65535`);
    }
  }
  if (previewHttpsPort === httpsPort)
    fail("--preview-https-port needs a port of its own");
  // What install publishes: k-factory, and its Preview (ticket 654, ADR 0064).
  const published = [
    { httpsPort, localPort: config.port, flag: "--https-port" },
    {
      httpsPort: previewHttpsPort,
      localPort: config.previewPort,
      flag: "--preview-https-port",
    },
  ];
  if (process.platform !== "darwin" && !dryRun) fail("install runs on macOS only");

  // Prerequisites: read-only checks, so they run in a dry run too.
  const { found, missing } = findPrerequisites([
    ...pathDirs,
    join(homedir(), ".local", "bin"),
  ]);
  if (missing.length > 0) {
    fail(`${missing.join(", ")} not found. See docs/setup.md for what to install first.`);
  }
  // Every prerequisite was found: `fail` exits otherwise.
  const tools = found as Record<Prerequisite, string>;
  if (!succeeds(tools.gh, ["auth", "status"])) {
    fail("the GitHub CLI isn't signed in. Run `gh auth login`, then install again.");
  }
  const tailscale = resolveTailscaleCli(pathDirs);
  if (!tailscale) fail("the Tailscale CLI was not found on PATH or in Tailscale.app");

  const identity = (() => {
    try {
      const status = parseTailscaleStatus(
        execFileSync(tailscale, ["status", "--json"], { encoding: "utf8" }),
      );
      return { login: flags.login ?? status.login, dnsName: status.dnsName };
    } catch (error) {
      fail((error as Error).message);
    }
  })();

  // Read before anything changes: if the port is someone else's, stop here.
  const serve = (() => {
    try {
      return readServeConfig(tailscale);
    } catch (error) {
      fail((error as Error).message);
    }
  })();
  const occupants = published.map((entry) => ({
    ...entry,
    use: portUse(serve, entry.httpsPort, entry.localPort),
  }));
  for (const { httpsPort: port, flag, use } of occupants) {
    if (use.kind === "other" && !flags.force) {
      const what = use.entry.targets.map((t) => `  ${t.description}`).join("\n");
      fail(
        `HTTPS port ${port} already serves something else:\n${what}\nNothing was changed. ` +
          `Pick another port with \`${flag} <n>\`, or replace it with \`--force\`.`,
      );
    }
  }

  const say = (line: string) => console.log(line);
  const step = async (description: string, action: () => void | Promise<void>) => {
    say(`${dryRun ? "would: " : ""}${description}`);
    if (!dryRun) await action();
  };

  say(
    dryRun
      ? "k-factory install: dry run, nothing will be changed.\n"
      : "k-factory install\n",
  );
  say(`  app        ${appDir} (${git(["rev-parse", "--short", "HEAD"])})`);
  say(`  data       ${config.dataDir}`);
  say(`  tmux       ${tools.tmux} (socket "${config.tmuxSocket}")`);
  say(
    `  claude     ${tools.claude} (${claudeCodeOnHost(claudeVersionOutput(tools.claude))})`,
  );
  say(`  gh         ${tools.gh}`);
  say(`  tailscale  ${tailscale}`);
  say(`  login      ${identity.login}`);
  say(`  logs       ${logDir}\n`);

  await step("build and test this checkout with its own Node and pnpm", () =>
    build(true),
  );

  // Stopping the old server leaves tmux, and every Session, running (AbandonProcessGroup).
  await step("stop the running LaunchAgents, if loaded", () => {
    bootout(SERVER_LABEL);
    bootout(UPDATE_LABEL);
  });

  const agentPath = [
    runtimeBin,
    ...new Set(
      [tools.tmux, tools.git, tools.claude, tools.gh, tailscale].map((tool) =>
        dirname(tool as string),
      ),
    ),
    "/opt/homebrew/bin",
    "/usr/local/bin",
    "/usr/bin",
    "/bin",
    "/usr/sbin",
    "/sbin",
  ].join(delimiter);
  const node = join(runtimeBin, "node");

  await step(`write ${plistOf(SERVER_LABEL)} and ${plistOf(UPDATE_LABEL)}`, () => {
    mkdirSync(agentsDir, { recursive: true });
    mkdirSync(logDir, { recursive: true });
    writeFileSync(
      plistOf(SERVER_LABEL),
      buildLaunchAgentPlist({
        label: SERVER_LABEL,
        programArguments: [node, join(appDir, "src", "server", "main.ts")],
        workingDirectory: appDir,
        logPath: join(logDir, "server.log"),
        env: {
          K_FACTORY_INSTANCE: "installed",
          K_FACTORY_ALLOWED_LOGIN: identity.login,
          K_FACTORY_CLAUDE: tools.claude,
          K_FACTORY_PREVIEW_HTTPS_PORT: String(previewHttpsPort),
          PATH: agentPath,
          HOME: homedir(),
        },
      }),
    );
    writeFileSync(
      plistOf(UPDATE_LABEL),
      buildLaunchAgentPlist({
        label: UPDATE_LABEL,
        programArguments: [node, join(appDir, "scripts", "cli.ts"), "update"],
        workingDirectory: appDir,
        logPath: join(logDir, "update.log"),
        env: { PATH: agentPath, HOME: homedir() },
        startInterval: UPDATE_INTERVAL_SECONDS,
      }),
    );
  });

  await step("load the LaunchAgents and wait for the server to answer", async () => {
    execFileSync("launchctl", ["bootstrap", domain, plistOf(SERVER_LABEL)]);
    execFileSync("launchctl", ["bootstrap", domain, plistOf(UPDATE_LABEL)]);
    await waitFor("the server to answer on 127.0.0.1", serverAnswers);
  });

  for (const { httpsPort: port, localPort, use } of occupants) {
    if (use.kind === "other") {
      const off = serveOffArgs(use.entry);
      await step(`replace what is on port ${port}: tailscale ${off.join(" ")}`, () => {
        execFileSync(tailscale, off, { stdio: "inherit" });
      });
    }
    const publish = servePublishArgs(port, localPort);
    await step(`publish on your tailnet: tailscale ${publish.join(" ")}`, () => {
      execFileSync(tailscale, publish, { stdio: "inherit" });
    });
  }

  const url = serveUrl(identity.dnsName, httpsPort);
  say(
    dryRun
      ? `\nDry run finished, nothing changed. k-factory would be at ${url}`
      : `\nInstalled. Open ${url} on a device on your tailnet.`,
  );
}

// --- update ---

/**
 * How long a restarted server has to answer before the update goes back: long enough for a
 * Snapshot and the migrations of a few megabytes (ADR 0052).
 */
const RESTART_SECONDS = 60;

/**
 * Moves this checkout to the newest main when there is one, builds it, runs the tests, and
 * restarts the server. If any of that fails, it goes back to the commit it had, so a bad
 * main never replaces a working install; when the new version had migrated the database, the
 * Snapshot taken before it goes back too (ADR 0052). Sessions keep running across the restart.
 * Every run leaves its outcome for Settings to show (#8, ADR 0019).
 */
async function update(): Promise<void> {
  const lock = join(config.dataDir, UPDATE_LOCK);
  mkdirSync(config.dataDir, { recursive: true });
  try {
    mkdirSync(lock);
  } catch {
    fail("another update is running");
  }
  let record: UpdateRecord;
  try {
    record = await runUpdate(
      {
        head: () => git(["rev-parse", "HEAD"]),
        fetch: () => git(["fetch", "--quiet", "origin", "main"]),
        newest: () => git(["rev-parse", "origin/main"]),
        dirty: () => git(["status", "--porcelain", "--untracked-files=no"]) !== "",
        fastForward: () => git(["merge", "--ff-only", "--quiet", "origin/main"]),
        build: () => build(true),
        rollback: (commit) => {
          git(["reset", "--hard", "--quiet", commit]);
          build(false);
        },
        restart: async () => {
          if (!loaded(SERVER_LABEL)) {
            // Not installed (a Dev checkout): nothing to restart. Installed but stopped (an
            // earlier go-back that couldn't start it): start it on the new commit.
            if (!existsSync(plistOf(SERVER_LABEL))) return true;
            execFileSync("launchctl", ["bootstrap", domain, plistOf(SERVER_LABEL)]);
            return answersWithin(serverAnswers, RESTART_SECONDS);
          }
          execFileSync("launchctl", ["kickstart", "-k", `${domain}/${SERVER_LABEL}`]);
          return answersWithin(serverAnswers, RESTART_SECONDS);
        },
        schema: () => {
          try {
            return schemaOf(config.dataDir);
          } catch {
            return 0;
          }
        },
        stop: () => bootout(SERVER_LABEL),
        putBackData: (schema, since) => {
          const snapshot = newestSnapshot(config.dataDir, schema, since);
          if (snapshot) putBack(config.dataDir, snapshot);
          return snapshot !== null;
        },
        start: async () => {
          execFileSync("launchctl", ["bootstrap", domain, plistOf(SERVER_LABEL)]);
          return answersWithin(serverAnswers, RESTART_SECONDS);
        },
        step: (name) => markStep(config.dataDir, name, Date.now()),
      },
      Date.now,
    );
    // Written while the lock is still held, so a later run's outcome can't be overwritten.
    recordUpdate(config.dataDir, record);
  } finally {
    // Freed before any exit: a lock left behind would stop every later update.
    rmSync(lock, { recursive: true, force: true });
  }
  const stamp = new Date(record.at).toISOString();
  if (record.outcome === "failed") fail(`${stamp} update failed: ${record.reason}`);
  console.log(
    record.outcome === "updated"
      ? `${stamp} updated ${record.from} -> ${record.to}`
      : `${stamp} up to date at ${record.from}`,
  );
}

// --- status ---

async function status(): Promise<void> {
  console.log(`app      ${appDir} at ${git(["log", "-1", "--format=%h %cs %s"])}`);
  console.log(
    `server   ${loaded(SERVER_LABEL) ? "loaded" : "not loaded"}, ${(await serverAnswers()) ? "answering" : "not answering"} on 127.0.0.1:${config.port}`,
  );
  console.log(
    `update   ${loaded(UPDATE_LABEL) ? `checks main every ${UPDATE_INTERVAL_SECONDS / 60} minutes` : "not loaded"}`,
  );
  const tailscale = resolveTailscaleCli(pathDirs);
  if (tailscale) {
    try {
      const serve = readServeConfig(tailscale);
      const own = findOwnEntries(serve, config.port);
      const preview = findOwnEntries(serve, config.previewPort);
      const { dnsName } = parseTailscaleStatus(
        execFileSync(tailscale, ["status", "--json"], { encoding: "utf8" }),
      );
      console.log(
        `tailnet  ${own.length ? own.map((e) => serveUrl(dnsName, e.port)).join(" ") : "not published"}`,
      );
      console.log(
        `preview  ${preview.length ? preview.map((e) => serveUrl(dnsName, e.port)).join(" ") : "not published"}`,
      );
    } catch (error) {
      console.log(`tailnet  ${(error as Error).message}`);
    }
  }
  const claude = claudeCodeOnPath();
  console.log(
    `claude   ${claude ? `${claude.path} (${claude.line})` : "not found on PATH"}`,
  );
  console.log(`logs     ${logDir}`);
}

// --- uninstall ---

async function uninstall(argv: string[]): Promise<void> {
  const { values: flags } = parseArgs({
    args: argv,
    options: { purge: { type: "boolean", default: false } },
  });
  bootout(UPDATE_LABEL);
  bootout(SERVER_LABEL);
  for (const label of [SERVER_LABEL, UPDATE_LABEL])
    rmSync(plistOf(label), { force: true });
  console.log("removed the LaunchAgents");

  const tailscale = resolveTailscaleCli(pathDirs);
  if (tailscale) {
    const serve = readServeConfig(tailscale);
    for (const entry of [
      ...findOwnEntries(serve, config.port),
      ...findOwnEntries(serve, config.previewPort),
    ]) {
      execFileSync(tailscale, serveOffArgs(entry), { stdio: "inherit" });
      console.log(`stopped publishing on port ${entry.port}`);
    }
  }
  if (succeeds("tmux", ["-L", config.tmuxSocket, "kill-server"])) {
    console.log("ended the running Sessions");
  }
  if (flags.purge) {
    rmSync(config.dataDir, { recursive: true, force: true });
    rmSync(logDir, { recursive: true, force: true });
    console.log(`deleted ${config.dataDir} and ${logDir}`);
    console.log(
      `\nDelete this checkout to finish: rm -rf "${leftToDelete(appDir, config.dataDir)}"`,
    );
  } else {
    console.log(`\nKept your data in ${config.dataDir}. Add --purge to delete it.`);
  }
}

// --- recover ---

/** Works with the server down: it reads the database (#153, docs/recovery.md). */
async function recover(argv: string[]): Promise<void> {
  const [action, ideaId] = argv;
  if (action === undefined) {
    const cli = shellQuote(join(appDir, "scripts", "k-factory"));
    process.stdout.write(recoveryReport(config.dataDir, cli));
    return;
  }
  if (action !== "save" || !ideaId) fail("usage: k-factory recover [save <idea id>]");
  try {
    const branch = await rescueIdea(config.dataDir, ideaId);
    console.log(`Saved to ${branch}. The folder is as it was.`);
  } catch (error) {
    fail((error as Error).message);
  }
}

const [command, ...rest] = process.argv.slice(2);
switch (command) {
  case "install":
    await install(rest);
    break;
  case "update":
    await update();
    break;
  case "status":
    await status();
    break;
  case "uninstall":
    await uninstall(rest);
    break;
  case "recover":
    await recover(rest);
    break;
  default:
    fail("usage: k-factory install | update | status | uninstall | recover");
}
