/**
 * The tmux driver. Every Session is a tmux session on k-factory's own socket, so Sessions
 * outlive the server, every Device and a server restart (ADR-0001). tmux is the only record of
 * which Sessions are running.
 */
import { execFile } from "node:child_process";
import { userInfo } from "node:os";
import { promisify } from "node:util";
import type { SessionState } from "../shared/api.ts";

const execFileAsync = promisify(execFile);

/** tmux session names are this prefix and the Session's id. */
const PREFIX = "kf-";

/** Binds a wheel key in a copy-mode table to scroll one line, where tmux's default does five. */
function oneLineWheelBinding(table: string, key: string, command: string): string[] {
  return ["bind-key", "-T", table, key, "select-pane", "\\;", "send-keys", "-X", command];
}

/**
 * Options set on the tmux server before each new Session: no status bar, mouse scrolling, and
 * a pane that stays when its program exits, so Claude Code's last words stay readable until
 * the Session is closed (ADR-0001).
 *
 * Each wheel report scrolls scrollback one line, so a phone's drag can follow the finger
 * line by line. The first report also scrolls as it enters copy mode, where tmux's default
 * only enters it. The web app sends five reports per desktop wheel step, so the desktop
 * keeps tmux's usual feel (`web/src/wheelReports.ts`).
 */
const SERVER_OPTIONS: string[][] = [
  ["set-option", "-wg", "remain-on-exit", "on"],
  ["set-option", "-g", "status", "off"],
  ["set-option", "-g", "mouse", "on"],
  ["set-option", "-g", "history-limit", "50000"],
  ["set-option", "-g", "set-clipboard", "on"],
  ["set-option", "-g", "default-terminal", "tmux-256color"],
  [
    "bind-key",
    "-T",
    "root",
    "WheelUpPane",
    "if-shell",
    "-F",
    "#{||:#{pane_in_mode},#{mouse_any_flag}}",
    "send-keys -M",
    "copy-mode -e ; send-keys -X scroll-up",
  ],
  ...["copy-mode", "copy-mode-vi"].flatMap((table) => [
    oneLineWheelBinding(table, "WheelUpPane", "scroll-up"),
    oneLineWheelBinding(table, "WheelDownPane", "scroll-down"),
  ]),
];

/** The owner's login shell, which every Session runs its program under for the full PATH. */
export function ownerShell(): string {
  return process.env.SHELL || userInfo().shell || "/bin/zsh";
}

/** The states of a Session that tmux still holds. */
export type HeldSessionState = Exclude<SessionState, "stopped">;

export class TmuxDriver {
  readonly socket: string;

  constructor(socket: string) {
    this.socket = socket;
  }

  /** The tmux target of Session `id`, matched exactly. */
  private sessionTarget(id: string): string {
    return `=${PREFIX}${id}`;
  }

  /** The tmux target of Session `id`'s pane, where Claude Code runs. */
  paneTarget(id: string): string {
    return `${this.sessionTarget(id)}:`;
  }

  /** The tmux arguments that attach a client to the Session, for the terminal's pty. */
  attachArgs(id: string): string[] {
    return ["-u", "-L", this.socket, "attach-session", "-t", this.sessionTarget(id)];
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
   * The state of every Session tmux holds, by id: running while Claude Code runs, exited once
   * it has ended and its pane stays. A Session tmux doesn't hold is stopped. Claude Code runs
   * in a Session's first pane; any pane the Owner splits off beside it doesn't count.
   */
  async sessionStates(): Promise<Map<string, HeldSessionState>> {
    let out: string;
    try {
      out = await this.run(["list-panes", "-a", "-F", "#{session_name} #{pane_dead}"]);
    } catch {
      return new Map(); // No tmux server: no Sessions.
    }
    const states = new Map<string, HeldSessionState>();
    // list-panes -a lists each session's panes in order, so its first line is the first pane.
    for (const line of out.split("\n")) {
      const [name, dead] = line.split(" ");
      if (!name?.startsWith(PREFIX)) continue;
      const id = name.slice(PREFIX.length);
      if (!states.has(id)) states.set(id, dead === "1" ? "exited" : "running");
    }
    return states;
  }

  async isRunning(id: string): Promise<boolean> {
    return (await this.sessionStates()).get(id) === "running";
  }

  /** Whether tmux still holds the Session, running or Exited. */
  async hasSession(id: string): Promise<boolean> {
    return (await this.sessionStates()).has(id);
  }

  /**
   * The Session's pane as terminal output, with its colours and its scrollback, so a copy of it
   * reads as the pane did.
   */
  /** How many lines Session `id`'s pane is scrolled back into scrollback; 0 at the live screen. */
  async scrollPosition(id: string): Promise<number> {
    const out = await this.run([
      "display-message",
      "-p",
      "-t",
      this.paneTarget(id),
      "#{scroll_position}",
    ]);
    return Number(out.trim() || 0);
  }

  async capture(id: string): Promise<string> {
    const out = await this.run([
      "capture-pane",
      "-p",
      "-e",
      "-J",
      "-S",
      "-",
      "-t",
      this.paneTarget(id),
    ]);
    // Drop the blank rows between the program's last words and tmux's "Pane is dead" line,
    // so the words are on screen and not scrolled away above a screenful of nothing.
    const lines = out.split("\n");
    const dropBlankEnd = () => {
      while (lines.length > 0 && lines.at(-1)?.trim() === "") lines.pop();
    };
    dropBlankEnd();
    const last = lines.pop();
    dropBlankEnd();
    if (last !== undefined) lines.push(last);
    return `${lines.join("\r\n")}\r\n`;
  }

  /**
   * The tmux `wait-for` channel Session `id`'s Claude Code signals once it is ready (see
   * claude-launch.ts). tmux remembers a signal sent before anyone waits, so there is no race.
   */
  readyChannel(id: string): string {
    return `${PREFIX}ready-${id}`;
  }

  /** Resolves once Session `id`'s Claude Code reports it is ready, or `release` is called. */
  async whenReady(id: string): Promise<void> {
    await this.run(["wait-for", this.readyChannel(id)]);
  }

  /** Stops waiting for Session `id` to be ready, when it has ended or never will be. */
  async release(id: string): Promise<void> {
    try {
      await this.run(["wait-for", "-S", this.readyChannel(id)]);
    } catch {
      // No tmux server.
    }
  }

  /**
   * Types `text` into the Session's input without sending it: one paste, bracketed when the
   * program asked for bracketed paste. `-r` keeps line breaks as line feeds, which Claude Code
   * takes as new lines in its input, where carriage returns would press Enter. Nothing presses
   * Enter after it (ADR-0006).
   */
  async typePrompt(id: string, text: string): Promise<void> {
    const buffer = `${PREFIX}prompt-${id}`;
    await this.run(
      ["set-buffer", "-b", buffer, "--", text],
      ["paste-buffer", "-p", "-r", "-d", "-b", buffer, "-t", this.paneTarget(id)],
    );
  }

  /** Ends Session `id`, and releases anything still waiting for it to be ready. */
  async killSession(id: string): Promise<void> {
    try {
      await this.run(["kill-session", "-t", this.sessionTarget(id)]);
    } catch {
      // Already gone.
    }
    await this.release(id);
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
