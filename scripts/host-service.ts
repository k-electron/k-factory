// The Host's service manager, which keeps k-factory's server up and runs its hourly update:
// launchd's LaunchAgents on a Mac, systemd's user units on Linux (ADR 0067). `cli.ts` asks
// this for each step, so install, update, status and uninstall read the same on both.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildLaunchAgentPlist,
  buildSystemdTimer,
  buildSystemdUnit,
  SERVER_LABEL,
  SERVER_UNIT,
  UPDATE_INTERVAL_SECONDS,
  UPDATE_LABEL,
  UPDATE_TIMER,
  UPDATE_UNIT,
} from "./install-lib.ts";

/** What runs, from where, with what: one agent's program, before it is a plist or a unit. */
export interface AgentSpec {
  programArguments: string[];
  workingDirectory: string;
  logPath: string;
  env: Record<string, string>;
}

export type Agent = "server" | "update";

export interface HostService {
  /** What the agents are called, for what install and uninstall print. */
  readonly kind: string;
  /** The files `write` makes. */
  readonly files: string[];
  write(server: AgentSpec, update: AgentSpec): void;
  /** Loads both agents: the server starts, and the update runs every hour. */
  load(): void;
  /** Whether the agent is loaded: the server up, or the update's schedule on. */
  loaded(agent: Agent): boolean;
  /** Whether install has written the server's agent: a Dev checkout has none. */
  installed(): boolean;
  /** Stops the agent, if loaded. Tmux, and every Session, keep running. */
  stop(agent: Agent): void;
  startServer(): void;
  restartServer(): void;
  /** Stops both agents and deletes their files. */
  remove(): void;
}

const succeeds = (command: string, args: string[]) =>
  spawnSync(command, args, { stdio: "ignore" }).status === 0;

function launchd(serviceDir: string): HostService {
  const domain = `gui/${process.getuid?.() ?? 501}`;
  const label = (agent: Agent) => (agent === "server" ? SERVER_LABEL : UPDATE_LABEL);
  const plist = (agent: Agent) => join(serviceDir, `${label(agent)}.plist`);
  const loaded = (agent: Agent) =>
    succeeds("launchctl", ["print", `${domain}/${label(agent)}`]);
  const stop = (agent: Agent) => {
    if (loaded(agent)) succeeds("launchctl", ["bootout", `${domain}/${label(agent)}`]);
  };
  const bootstrap = (agent: Agent) =>
    execFileSync("launchctl", ["bootstrap", domain, plist(agent)]);
  return {
    kind: "LaunchAgents",
    files: [plist("server"), plist("update")],
    write(server, update) {
      mkdirSync(serviceDir, { recursive: true });
      writeFileSync(
        plist("server"),
        buildLaunchAgentPlist({ label: SERVER_LABEL, ...server }),
      );
      writeFileSync(
        plist("update"),
        buildLaunchAgentPlist({
          label: UPDATE_LABEL,
          ...update,
          startInterval: UPDATE_INTERVAL_SECONDS,
        }),
      );
    },
    load() {
      bootstrap("server");
      bootstrap("update");
    },
    loaded,
    installed: () => existsSync(plist("server")),
    stop,
    startServer: () => bootstrap("server"),
    restartServer: () =>
      execFileSync("launchctl", ["kickstart", "-k", `${domain}/${SERVER_LABEL}`]),
    remove() {
      stop("update");
      stop("server");
      for (const agent of ["server", "update"] as const)
        rmSync(plist(agent), { force: true });
    },
  };
}

function systemd(serviceDir: string): HostService {
  const unit = (agent: Agent) => (agent === "server" ? SERVER_UNIT : UPDATE_TIMER);
  const files = [SERVER_UNIT, UPDATE_UNIT, UPDATE_TIMER].map((name) =>
    join(serviceDir, name),
  );
  const systemctl = (...args: string[]) => execFileSync("systemctl", ["--user", ...args]);
  const loaded = (agent: Agent) =>
    succeeds("systemctl", ["--user", "is-active", "--quiet", unit(agent)]);
  const stop = (agent: Agent) => {
    if (loaded(agent)) systemctl("stop", unit(agent));
  };
  return {
    kind: "systemd user units",
    files,
    write(server, update) {
      mkdirSync(serviceDir, { recursive: true });
      writeFileSync(
        join(serviceDir, SERVER_UNIT),
        buildSystemdUnit({ description: "k-factory", ...server }),
      );
      writeFileSync(
        join(serviceDir, UPDATE_UNIT),
        buildSystemdUnit({ description: "k-factory update", ...update, oneshot: true }),
      );
      writeFileSync(
        join(serviceDir, UPDATE_TIMER),
        buildSystemdTimer({
          description: "Check for a new k-factory every hour",
          unit: UPDATE_UNIT,
          seconds: UPDATE_INTERVAL_SECONDS,
        }),
      );
      systemctl("daemon-reload");
    },
    load: () => systemctl("enable", "--now", SERVER_UNIT, UPDATE_TIMER),
    loaded,
    installed: () => existsSync(join(serviceDir, SERVER_UNIT)),
    stop,
    startServer: () => systemctl("start", SERVER_UNIT),
    restartServer: () => systemctl("restart", SERVER_UNIT),
    remove() {
      succeeds("systemctl", ["--user", "disable", "--now", UPDATE_TIMER, SERVER_UNIT]);
      for (const file of files) rmSync(file, { force: true });
      succeeds("systemctl", ["--user", "daemon-reload"]);
    },
  };
}

/** The Host's service manager: launchd on a Mac, systemd's user manager anywhere else. */
export function hostService(platform: NodeJS.Platform, serviceDir: string): HostService {
  return platform === "darwin" ? launchd(serviceDir) : systemd(serviceDir);
}
