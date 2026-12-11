/**
 * The instance a server runs as. The Dev instance runs from a checkout; the Installed instance
 * is the one `scripts/k-factory install` sets up on the Host. They share nothing: not the port,
 * the tmux socket or the data folder, so working on k-factory never touches the Sessions in use.
 */
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export interface InstanceConfig {
  port: number;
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

const PRESETS = {
  dev: { port: 7790, tmuxSocket: "k-factory-dev", dataDir: resolve(".data") },
  installed: {
    port: 7780,
    tmuxSocket: "k-factory",
    dataDir: join(homedir(), "Library", "Application Support", "k-factory", "data"),
  },
} as const;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): InstanceConfig {
  const preset = env.K_FACTORY_INSTANCE === "installed" ? PRESETS.installed : PRESETS.dev;
  return {
    port: Number(env.K_FACTORY_PORT ?? preset.port),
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
