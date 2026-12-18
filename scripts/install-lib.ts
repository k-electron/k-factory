// The pure parts of the `k-factory` commands: reading Tailscale's status, and writing the
// LaunchAgents (a Mac) or systemd user units (Linux). `cli.ts` runs the programs; these only take and return plain data, so they
// are tested on any machine (test/install-lib.test.ts).
import { accessSync, constants, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { CLAUDE_CODE_VERSION, versionOf } from "../src/server/claude-code.ts";

export const SERVER_LABEL = "com.k-factory.server";
export { UPDATE_LABEL, UPDATE_UNIT } from "../src/server/updater.ts";
/** The server's systemd user unit on a Linux Host (ADR 0067). */
export const SERVER_UNIT = "k-factory.service";
/** The timer that runs the update's unit every hour on a Linux Host. */
export const UPDATE_TIMER = "k-factory-update.timer";
/** How often the update agent looks for a new version of main, in seconds. */
export const UPDATE_INTERVAL_SECONDS = 3600;

const TAILSCALE_APP_CLI = "/Applications/Tailscale.app/Contents/MacOS/Tailscale";

function isExecutableFile(path: string): boolean {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/** The first executable file called `name` in `dirs`, like `which`. */
export function findExecutable(name: string, dirs: string[]): string | undefined {
  for (const dir of dirs) {
    const candidate = join(dir, name);
    if (isExecutableFile(candidate)) return candidate;
  }
  return undefined;
}

/** The programs the Host needs before install, besides Tailscale. */
export const PREREQUISITES = ["tmux", "git", "claude", "gh"] as const;

export type Prerequisite = (typeof PREREQUISITES)[number];

/** Where each prerequisite is in `dirs`, and which are missing. */
export function findPrerequisites(dirs: string[]): {
  found: Partial<Record<Prerequisite, string>>;
  missing: Prerequisite[];
} {
  const found: Partial<Record<Prerequisite, string>> = {};
  const missing: Prerequisite[] = [];
  for (const name of PREREQUISITES) {
    const path = findExecutable(name, dirs);
    if (path) found[name] = path;
    else missing.push(name);
  }
  return { found, missing };
}

/**
 * The Host's Claude Code, read from what `claude --version` printed (null when it couldn't run),
 * beside the pinned version k-factory is checked against (ADR 0053). Sessions run the Host's own
 * Claude Code, newer or not, so the line only names both and never warns (ADR 0054, issue 414).
 */
export function claudeCodeOnHost(versionOutput: string | null): string {
  const version = versionOutput === null ? null : versionOf(versionOutput);
  if (version === CLAUDE_CODE_VERSION)
    return `${version}, the version k-factory is checked against`;
  return `${version ?? "version unknown"}, k-factory is checked against ${CLAUDE_CODE_VERSION}`;
}

/**
 * What is left to delete after `uninstall --purge`: the folder docs/setup.md made for the clone
 * and the data, when the clone is in it beside the data (ticket 389), else the clone alone.
 */
export function leftToDelete(appDir: string, dataDir: string): string {
  const folder = dirname(appDir);
  return dirname(dataDir) === folder ? folder : appDir;
}

/**
 * The environment the Host's build runs the tests in: `env` with a home inside the checkout's
 * `.runtime/`, so what the tests and their tools write under a home (Vitest's token in
 * `~/Library/Application Support/vitest`, for one) is deleted with the checkout and nothing else
 * on the Mac changes (PRINCIPLES.md 10, ticket 389).
 */
export function testEnv(appDir: string, env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return { ...env, HOME: join(appDir, ".runtime", "home") };
}

/** `tailscale` from PATH, else the CLI inside Tailscale.app, else undefined. */
export function resolveTailscaleCli(pathDirs: string[]): string | undefined {
  return (
    findExecutable("tailscale", pathDirs) ??
    (isExecutableFile(TAILSCALE_APP_CLI) ? TAILSCALE_APP_CLI : undefined)
  );
}

export interface TailscaleIdentity {
  /** The tailnet login of the user this node belongs to. */
  login: string;
  /** This node's tailnet name, e.g. `<host>.<tailnet>.ts.net` (no trailing dot). */
  dnsName: string;
  /** Whether the tailnet will get an HTTPS certificate for `dnsName`, which `tailscale serve` needs. */
  httpsCertificates: boolean;
}

/** Reads the output of `tailscale status --json`. */
export function parseTailscaleStatus(json: string): TailscaleIdentity {
  const status = JSON.parse(json) as {
    Self?: { UserID?: number; DNSName?: string };
    User?: Record<string, { LoginName?: string }>;
    CertDomains?: string[] | null;
  };
  const userId = status.Self?.UserID;
  const login =
    userId === undefined ? undefined : status.User?.[String(userId)]?.LoginName;
  if (!login) {
    throw new Error(
      "Could not read your tailnet login from `tailscale status --json`. Is Tailscale running and logged in?",
    );
  }
  const dnsName = (status.Self?.DNSName ?? "").replace(/\.$/, "");
  const httpsCertificates = (status.CertDomains ?? []).includes(dnsName);
  return { login, dnsName, httpsCertificates };
}

function xml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/**
 * A LaunchAgent plist.
 * - The server agent has `KeepAlive`: it starts at login and after a crash.
 * - The update agent has `StartInterval` instead: launchd runs it every so often.
 * - `AbandonProcessGroup`: when launchd stops the job it must not kill the rest of its
 *   process group, which is where tmux, and so every Session, may live (ADR-0001).
 */
export function buildLaunchAgentPlist(options: {
  label: string;
  programArguments: string[];
  workingDirectory: string;
  logPath: string;
  env: Record<string, string>;
  /** Run every this many seconds; omitted for an always-on agent. */
  startInterval?: number;
}): string {
  const env = Object.entries(options.env)
    .map(
      ([key, value]) => `    <key>${xml(key)}</key>\n    <string>${xml(value)}</string>`,
    )
    .join("\n");
  const args = options.programArguments
    .map((arg) => `    <string>${xml(arg)}</string>`)
    .join("\n");
  const schedule =
    options.startInterval === undefined
      ? "  <key>RunAtLoad</key>\n  <true/>\n  <key>KeepAlive</key>\n  <true/>"
      : `  <key>StartInterval</key>\n  <integer>${options.startInterval}</integer>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${xml(options.label)}</string>
  <key>ProgramArguments</key>
  <array>
${args}
  </array>
  <key>WorkingDirectory</key>
  <string>${xml(options.workingDirectory)}</string>
  <key>EnvironmentVariables</key>
  <dict>
${env}
  </dict>
${schedule}
  <key>AbandonProcessGroup</key>
  <true/>
  <key>StandardOutPath</key>
  <string>${xml(options.logPath)}</string>
  <key>StandardErrorPath</key>
  <string>${xml(options.logPath)}</string>
</dict>
</plist>
`;
}

/** Where the Host's service manager keeps k-factory's agents, and where their logs go. */
export function hostPaths(
  platform: NodeJS.Platform,
  home: string,
): { serviceDir: string; logDir: string } {
  return platform === "darwin"
    ? {
        serviceDir: join(home, "Library", "LaunchAgents"),
        logDir: join(home, "Library", "Logs", "k-factory"),
      }
    : {
        serviceDir: join(home, ".config", "systemd", "user"),
        logDir: join(home, ".local", "state", "k-factory"),
      };
}

/** `%` starts a specifier in every unit setting: written `%%` it is a plain `%`. */
const unitText = (text: string) => text.replaceAll("%", "%%");

/** A quoted word of a unit setting: backslashes and quotes escaped (`systemd.syntax(7)`). */
const unitWord = (text: string) =>
  `"${unitText(text).replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;

/**
 * A systemd user unit for k-factory on a Linux Host (ADR 0067).
 * - The server is `simple` and restarts after a crash; it starts with the user's manager.
 * - The update is a `oneshot`, run by its timer (`buildSystemdTimer`).
 * - `KillMode=process`: stopping the unit stops its own process only, not the rest of its
 *   group, which is where tmux, and so every Session, may live (ADR-0001), as
 *   `AbandonProcessGroup` does on a Mac.
 */
export function buildSystemdUnit(options: {
  description: string;
  programArguments: string[];
  workingDirectory: string;
  logPath: string;
  env: Record<string, string>;
  /** A run that ends, started by a timer, rather than an always-on server. */
  oneshot?: boolean;
}): string {
  // In ExecStart `$` starts a variable: written `$$` it is a plain `$`.
  const exec = options.programArguments
    .map((arg) => unitWord(arg).replaceAll("$", () => "$$"))
    .join(" ");
  const env = Object.entries(options.env)
    .map(([key, value]) => `Environment=${unitWord(`${key}=${value}`)}`)
    .join("\n");
  const log = unitText(options.logPath);
  const lines = [
    "[Unit]",
    `Description=${options.description}`,
    "",
    "[Service]",
    `Type=${options.oneshot ? "oneshot" : "simple"}`,
    `WorkingDirectory=${unitText(options.workingDirectory)}`,
    `ExecStart=${exec}`,
    env,
    ...(options.oneshot ? [] : ["Restart=always", "RestartSec=5"]),
    "KillMode=process",
    `StandardOutput=append:${log}`,
    `StandardError=append:${log}`,
    ...(options.oneshot ? [] : ["", "[Install]", "WantedBy=default.target"]),
  ];
  return `${lines.join("\n")}\n`;
}

/** A timer that runs `unit` every `seconds`, counted from when it starts and from each run. */
export function buildSystemdTimer(options: {
  description: string;
  unit: string;
  seconds: number;
}): string {
  return [
    "[Unit]",
    `Description=${options.description}`,
    "",
    "[Timer]",
    `Unit=${options.unit}`,
    `OnActiveSec=${options.seconds}`,
    `OnUnitActiveSec=${options.seconds}`,
    "",
    "[Install]",
    "WantedBy=timers.target",
    "",
  ].join("\n");
}
