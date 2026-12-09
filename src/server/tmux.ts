/**
 * The tmux driver. Every Session is a tmux session on k-factory's own socket, so Sessions
 * outlive the server, the browser and a server restart (ADR-0001). tmux is the only record of
 * which Sessions are running.
 */
import { execFile } from "node:child_process";
import { userInfo } from "node:os";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/** tmux session names are this prefix and the Session's id. */
const PREFIX = "kf-";

/**
 * Options set on the tmux server before each new Session: no status bar, mouse scrolling, and
 * a pane that stays when its program exits, so Claude Code's last words stay readable until
 * the Session is closed (ADR-0001).
 */
const SERVER_OPTIONS: string[][] = [
  ["set-option", "-wg", "remain-on-exit", "on"],
  ["set-option", "-g", "status", "off"],
  ["set-option", "-g", "mouse", "on"],
  ["set-option", "-g", "history-limit", "50000"],
  ["set-option", "-g", "set-clipboard", "on"],
  ["set-option", "-g", "default-terminal", "tmux-256color"],
];

/** The owner's login shell, which every Session runs its program under for the full PATH. */
export function ownerShell(): string {
  return process.env.SHELL || userInfo().shell || "/bin/zsh";
}

export type PaneState = "running" | "exited";

export class TmuxDriver {
  readonly socket: string;

  constructor(socket: string) {
    this.socket = socket;
  }

  /** The tmux arguments that attach a client to the Session, for the terminal's pty. */
  attachArgs(id: string): string[] {
    return ["-u", "-L", this.socket, "attach-session", "-t", `=${PREFIX}${id}`];
  }

  /**
   * The environment tmux runs with: k-factory's own, minus anything that would make a Session
   * think it runs inside another tmux or inside Claude Code.
   */
  env(): NodeJS.ProcessEnv {
    const { TMUX: _tmux, TMUX_PANE: _pane, ...env } = process.env;
    for (const name of Object.keys(env)) {
      if (name === "CLAUDECODE" || name.startsWith("CLAUDE_CODE_")) delete env[name];
    }
    return env;
  }

  private async run(...commands: string[][]): Promise<string> {
    const args = ["-u", "-L", this.socket];
    commands.forEach((command, index) => {
      if (index > 0) args.push(";");
      args.push(...command);
    });
    const { stdout } = await execFileAsync("tmux", args, { env: this.env() });
    return stdout;
  }

  /**
   * Starts Session `id` in `folder`, running `program` with `args` under the owner's login
   * shell, so it gets their PATH even though launchd provides a bare environment. The folder
   * and arguments are passed as arguments, never spliced into the script.
   */
  async createSession(
    id: string,
    folder: string,
    program: string,
    args: readonly string[],
  ): Promise<void> {
    await this.run(...SERVER_OPTIONS, [
      "new-session",
      "-d",
      "-s",
      PREFIX + id,
      "-c",
      folder,
      "-x",
      "120",
      "-y",
      "40",
      "--",
      ownerShell(),
      "-l",
      "-c",
      'cd -- "$1" && shift && exec "$@"',
      "k-factory",
      folder,
      program,
      ...args,
    ]);
  }

  /**
   * Every Session tmux holds, by id: `running` while its program runs, `exited` once the
   * program has ended and its pane stays.
   */
  async panes(): Promise<Map<string, PaneState>> {
    let out: string;
    try {
      out = await this.run(["list-panes", "-a", "-F", "#{session_name} #{pane_dead}"]);
    } catch {
      return new Map(); // No tmux server: no Sessions.
    }
    const panes = new Map<string, PaneState>();
    for (const line of out.split("\n")) {
      const [name, dead] = line.split(" ");
      if (!name?.startsWith(PREFIX)) continue;
      panes.set(name.slice(PREFIX.length), dead === "1" ? "exited" : "running");
    }
    return panes;
  }

  /** The ids of the Sessions whose program is running. */
  async running(): Promise<Set<string>> {
    const panes = await this.panes();
    return new Set(
      [...panes].filter(([, state]) => state === "running").map(([id]) => id),
    );
  }

  async isRunning(id: string): Promise<boolean> {
    return (await this.panes()).get(id) === "running";
  }

  /** Whether tmux still holds the Session's pane, running or exited. */
  async hasSession(id: string): Promise<boolean> {
    return (await this.panes()).has(id);
  }

  /**
   * Types `text` into the Session as one bracketed paste, then presses Enter. A paste keeps a
   * multi-line Prompt together: typing it would press Enter at each line break and send it
   * early.
   */
  async sendPrompt(id: string, text: string): Promise<void> {
    const target = `=${PREFIX}${id}:`;
    const buffer = `kf-prompt-${id}`;
    await this.run(["set-buffer", "-b", buffer, "--", text]);
    await this.run(["paste-buffer", "-p", "-d", "-b", buffer, "-t", target]);
    await this.run(["send-keys", "-t", target, "Enter"]);
  }

  async killSession(id: string): Promise<void> {
    try {
      await this.run(["kill-session", "-t", `=${PREFIX}${id}`]);
    } catch {
      // Already gone.
    }
  }

  /** Ends the tmux server and every Session on this socket. Tests use it to clean up. */
  async killServer(): Promise<void> {
    try {
      await this.run(["kill-server"]);
    } catch {
      // No server.
    }
  }
}
