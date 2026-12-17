/**
 * The instance a server runs as. The Dev instance runs from a checkout; the Installed instance
 * is the one `scripts/k-factory install` sets up on the Host. They share nothing: not the port,
 * the tmux socket or the data folder, so working on k-factory never touches the Sessions in use.
 */
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export interface InstanceConfig {
  port: number;
  /**
   * The Preview's own listener on the loopback (ticket 654, ADR 0064): k-factory's port plus
   * one. `tailscale serve` publishes it on `previewHttpsPort`.
   */
  previewPort: number;
  /** The tailnet HTTPS port the Preview is published on, where its links send the browser. */
  previewHttpsPort: number;
  dataDir: string;
  tmuxSocket: string;
  /** The one tailnet login let in. Empty refuses everyone. */
  allowedLogin: string;
  /** The program a Claude Session runs. Tests point it at a stand-in. */
  claudeProgram: string;
  /**
   * The Owner's own Claude Code settings folder, `CLAUDE_CONFIG_DIR` or `~/.claude`, where their
   * status line is (ticket 166). Tests point it at a folder of their own.
   */
  claudeConfigDir: string;
  /**
   * The folder the Workspace folder picker browses under, and never above: Home on the Host
   * (ticket 7, ADR 0042). Tests point it at a folder of their own.
   */
  folderRoot: string;
  /** The GitHub CLI, which opens Ideas' Issues. Tests point it at a stand-in. */
  ghProgram: string;
  /** The built front end, served at `/` when it exists. */
  webDir: string;
}

/** The tailnet HTTPS port the Preview is published on unless install says otherwise. */
export const DEFAULT_PREVIEW_HTTPS_PORT = 10000;

/**
 * The folder an installed k-factory lives in on the Host: the checkout (`app/`) and its data
 * (`data/`). A Mac keeps it under Application Support; Linux under `~/.local/share` (ADR 0067).
 */
export function installRoot(
  platform: NodeJS.Platform = process.platform,
  home: string = homedir(),
): string {
  return platform === "darwin"
    ? join(home, "Library", "Application Support", "k-factory")
    : join(home, ".local", "share", "k-factory");
}

const PRESETS = {
  dev: { port: 7790, tmuxSocket: "k-factory-dev", dataDir: resolve(".data") },
  installed: {
    port: 7780,
    tmuxSocket: "k-factory",
    dataDir: join(installRoot(), "data"),
  },
} as const;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): InstanceConfig {
  const preset = env.K_FACTORY_INSTANCE === "installed" ? PRESETS.installed : PRESETS.dev;
  const port = Number(env.K_FACTORY_PORT ?? preset.port);
  return {
    port,
    previewPort: Number(env.K_FACTORY_PREVIEW_PORT ?? preset.port + 1),
    previewHttpsPort: Number(
      env.K_FACTORY_PREVIEW_HTTPS_PORT ?? DEFAULT_PREVIEW_HTTPS_PORT,
    ),
    dataDir: env.K_FACTORY_DATA_DIR ?? preset.dataDir,
    tmuxSocket: env.K_FACTORY_TMUX_SOCKET ?? preset.tmuxSocket,
    allowedLogin: env.K_FACTORY_ALLOWED_LOGIN ?? "",
    claudeProgram: env.K_FACTORY_CLAUDE ?? "claude",
    claudeConfigDir: env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"),
    folderRoot: homedir(),
    ghProgram: env.K_FACTORY_GH ?? "gh",
    webDir: env.K_FACTORY_WEB_DIR ?? resolve("dist", "web"),
  };
}
