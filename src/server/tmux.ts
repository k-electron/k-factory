/**
 * The tmux driver. Every Session is a tmux session on k-factory's own socket, so Sessions
 * outlive the server, every Device and a server restart (ADR-0001). tmux is the only record of
 * which Sessions are running.
 */
import { execFile } from "node:child_process";
import { userInfo } from "node:os";
import { promisify } from "node:util";
import type {
  ContextReading,
  ExitStatus,
  SessionAttention,
  SessionState,
  SessionTurn,
  TerminalSize,
} from "../shared/api.ts";
import { type PlanReading, readStatus } from "./meters.ts";
import type { ReportedConversation } from "./transcript.ts";

const execFileAsync = promisify(execFile);

/** tmux session names are this prefix and the Session's id. */
const PREFIX = "kf-";

/**
 * The tmux pane option a Session is Waiting by (#5, ADR 0020): set by Claude Code's hooks
 * (`claude-launch.ts`) while it has stopped partway through a turn for the Owner.
 */
export const WAITING_OPTION = "@kf-waiting";
/**
 * The tmux pane option a Session's turn is marked by (#354, ADR 0059): 1 while Claude Code works
 * on a turn, 0 once the turn is the Owner's. A pane without it has not been marked yet, as while
 * its Claude Code starts, and reads as Working.
 */
export const WORKING_OPTION = "@kf-working";
/**
 * The pane options a Session's `SessionStart` hook sets: the conversation its Claude Code is
 * on, and that conversation's transcript file, empty when Claude Code named none (#141).
 */
export const CONVERSATION_OPTION = "@kf-conversation";
/**
 * The pane option the launcher puts Claude Code's exit status in, as the shell saw it (#149).
 * tmux's own `pane_dead_status` can stay empty while Claude Code's process waits to be reaped.
 */
export const EXIT_OPTION = "@kf-exit";
/**
 * The pane option the launcher sets when a resume failed and it started the conversation
 * afresh instead (#150).
 */
export const FELL_BACK_OPTION = "@kf-fell-back";
/** The pane option the `SessionStart` hook puts its `source` in: startup, resume, clear or compact. */
export const SOURCE_OPTION = "@kf-source";
export const TRANSCRIPT_OPTION = "@kf-transcript";
/**
 * The pane option that counts the turns Claude Code's hooks have nudged about (ticket 143):
 * `UserPromptSubmit` and `Stop` each add one, so the Reading view hears of a turn even when
 * the transcript file's change went unseen.
 */
export const NUDGES_OPTION = "@kf-nudges";
/**
 * How many times Claude Code has finished compacting the pane's conversation (ticket 658): its
 * `SessionStart` hook adds one when the source is `compact`, as the nudges count turns.
 */
export const COMPACTIONS_OPTION = "@kf-compactions";
/**
 * The pane options the status line sets (ticket 166): Claude Code's status line JSON, on one
 * line, and the second it was read.
 */
export const STATUS_OPTION = "@kf-status";
export const STATUS_AT_OPTION = "@kf-status-at";
/** The pane option the `StopFailure` hook sets to the second a turn stopped on the rate limit. */
export const LIMITED_OPTION = "@kf-limited-at";
/**
 * The pane option the same hook sets to its pane's nudge count then (ticket 656): while the count
 * is still that, nothing was sent to the Session after its stop on the rate limit.
 */
export const LIMITED_NUDGES_OPTION = "@kf-limited-nudges";
/**
 * The pane option k-factory sets to its pane's nudge count as it types text in unsent (ticket
 * 668): while the count is still that, no message has been sent since, so the text still waits in
 * Claude Code's input.
 */
export const TYPED_NUDGES_OPTION = "@kf-typed-nudges";

/** The tmux session option a Session's Bell is held in; set means rung (#5, ADR 0020). */
const BELL_OPTION = "@kf-bell";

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
  // `sync` wraps each full redraw in a synchronized update (DEC mode 2026), so a Device that
  // connects again swaps its old screen for the new one in one frame (#51, from k-bench).
  // `hyperlinks` passes a program's `OSC 8` links on to the browser, which opens them (#680).
  ["set-option", "-g", "terminal-features[100]", "xterm*:sync:hyperlinks"],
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
  // The Bell, as in k-bench: viewing a Session is a tmux client attached to it, which is what
  // a terminal on a Device is. tmux runs both hooks in its one thread, so no bell slips between
  // deciding and acting: a bell is kept only while no client is attached to the Session that
  // rang, and a client attaching clears it.
  ["set-option", "-wg", "monitor-bell", "on"],
  ["set-option", "-g", "bell-action", "any"],
  [
    "set-hook",
    "-g",
    "alert-bell",
    `if-shell -F "#{==:#{session_attached},0}" { set-option ${BELL_OPTION} 1 }`,
  ],
  ["set-hook", "-g", "client-attached", `set-option -u ${BELL_OPTION}`],
];

/**
 * How long a new Session waits for a killed tmux server to finish going. It goes as soon as its
 * clients have left, which takes moments even on a busy Host.
 */
const EXITING_SERVER_WAIT_MS = 5000;
/** How often a new Session tries again while that server is going. */
const EXITING_SERVER_POLL_MS = 50;

/** Whether tmux failed because its server was going as the command reached it. */
function fromExitingServer(error: unknown): boolean {
  const stderr = String((error as { stderr?: unknown }).stderr ?? "");
  return /server exited unexpectedly|lost server/.test(stderr);
}

/** The owner's login shell, which every Session runs its program under for the full PATH. */
export function ownerShell(): string {
  return process.env.SHELL || userInfo().shell || "/bin/zsh";
}

/** The states of a Session that tmux still holds. */
export type HeldSessionState = Exclude<SessionState, "stopped">;

/**
 * A Session tmux holds: its state, what it needs from the Owner (#5), and the conversation its
 * Claude Code last reported, unchecked and "" before any report (#148).
 */
export interface HeldSession {
  state: HeldSessionState;
  attention: SessionAttention | null;
  /** Whose turn it is, while it runs (#354); null once Exited. */
  turn: SessionTurn | null;
  conversation: string;
  /** The transcript file of that conversation, unchecked and "" before any report (#152). */
  transcript: string;
  /** How Claude Code ended, once the Session is Exited: its exit code or its signal. */
  exit: ExitStatus | null;
  /** Its resume found no conversation, so a new one started in its place (#150). */
  conversationNotFound: boolean;
  /** How many times its hooks have nudged that a turn began or ended (ticket 143). */
  nudges: number;
  /** How many times Claude Code has finished compacting its conversation (ticket 658). */
  compactions: number;
  /** Its context fill, as its status line last reported it; null before (ticket 166). */
  context: ContextReading | null;
  /** The plan's windows, as its status line last reported them; null when it had none. */
  plan: PlanReading | null;
  /** When it last stopped on the rate limit, in ms since the epoch; null if it never has. */
  limitedAt: number | null;
  /**
   * Its nudge count when it last stopped on the rate limit (ticket 656); null if it never has,
   * or for a pane launched before k-factory marked it.
   */
  limitedNudges: number | null;
  /** A Prompt or draft k-factory typed in still waits unsent in Claude Code's input (ticket 668). */
  promptTyped: boolean;
}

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
   * think it runs inside another tmux or inside Claude Code, and minus the instance's own
   * `K_FACTORY_*` settings, which tmux would hand to every Session it starts (#527).
   */
  env(): NodeJS.ProcessEnv {
    const { TMUX: _tmux, TMUX_PANE: _pane, ...env } = process.env;
    for (const name of Object.keys(env)) {
      if (name === "CLAUDECODE" || name.startsWith("CLAUDE_CODE_")) delete env[name];
      if (name.startsWith("K_FACTORY_")) delete env[name];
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
   *
   * A tmux server that was killed goes only once its last client has left, such as a wait for
   * a Session to be ready. Until then it lists no Sessions but turns a new one away, so the
   * Session is started again once that server has gone, rather than failing (ticket 207).
   */
  async createSession(
    id: string,
    folder: string,
    program: string,
    args: readonly string[],
  ): Promise<void> {
    const deadline = Date.now() + EXITING_SERVER_WAIT_MS;
    for (;;) {
      try {
        return await this.startSession(id, folder, program, args);
      } catch (error) {
        if (!fromExitingServer(error) || Date.now() > deadline) throw error;
        await new Promise((done) => setTimeout(done, EXITING_SERVER_POLL_MS));
      }
    }
  }

  private async startSession(
    id: string,
    folder: string,
    program: string,
    args: readonly string[],
  ): Promise<void> {
    await this.run(
      ...SERVER_OPTIONS,
      [
        "new-session",
        "-d",
        "-s",
        PREFIX + id,
        // Asks programs that test for it to write their links as `OSC 8` hyperlinks (#680).
        "-e",
        "FORCE_HYPERLINK=1",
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
      ],
      [
        // k-factory sizes each Session's window itself, from the terminal the Owner last turned
        // to (`resizeWindow`, ADR 0023): tmux can't tell a hidden tab from one the Owner sees.
        // Set on the window, not globally: tmux 3.4's server exits on `new-session -d` while the
        // global value is manual.
        "set-option",
        "-w",
        "-t",
        this.paneTarget(id),
        "window-size",
        "manual",
      ],
    );
  }

  /**
   * The state of every Session tmux holds, by id: running while Claude Code runs, exited once
   * it has ended and its pane stays. A Session tmux doesn't hold is stopped. Claude Code runs
   * in a Session's first pane; any pane the Owner splits off beside it doesn't count.
   */
  async sessionStates(): Promise<Map<string, HeldSessionState>> {
    return new Map([...(await this.held())].map(([id, { state }]) => [id, state]));
  }

  /**
   * Every Session tmux holds, by id, with its state and what it needs from the Owner: Waiting
   * while its pane is marked so, else a Bell while its session holds one. An Exited Session
   * needs nothing: its Claude Code has ended.
   */
  async held(): Promise<Map<string, HeldSession>> {
    let out: string;
    try {
      out = await this.run([
        "list-panes",
        "-a",
        "-F",
        // The status JSON comes last, after a tab, since it holds spaces of its own; the
        // transcript comes last before the tab, since a path may hold spaces.
        `#{session_name} #{pane_dead} #{${WAITING_OPTION}} #{${BELL_OPTION}} #{${CONVERSATION_OPTION}} #{pane_dead_status} #{pane_dead_signal} #{${EXIT_OPTION}} #{${FELL_BACK_OPTION}} #{${SOURCE_OPTION}} 0#{${NUDGES_OPTION}} 0#{${COMPACTIONS_OPTION}} #{${LIMITED_OPTION}} #{${WORKING_OPTION}} #{${LIMITED_NUDGES_OPTION}} #{${TYPED_NUDGES_OPTION}} #{${STATUS_AT_OPTION}} #{${TRANSCRIPT_OPTION}}\t#{${STATUS_OPTION}}`,
      ]);
    } catch {
      return new Map(); // No tmux server: no Sessions.
    }
    const held = new Map<string, HeldSession>();
    // list-panes -a lists each session's panes in order, so its first line is the first pane.
    for (const line of out.split("\n")) {
      const tab = line.indexOf("\t");
      const fields = (tab === -1 ? line : line.slice(0, tab)).split(" ");
      const statusJson = tab === -1 ? "" : line.slice(tab + 1);
      const [
        name,
        dead,
        waiting,
        bell,
        conversation = "",
        status,
        signal,
        recorded,
        fellBack,
        source,
        nudges,
        compactions,
        limited,
        working,
        limitedNudges,
        typedNudges,
        statusAt = "",
        ...transcript
      ] = fields;
      if (!name?.startsWith(PREFIX)) continue;
      const id = name.slice(PREFIX.length);
      if (held.has(id)) continue;
      const state = dead === "1" ? "exited" : "running";
      const attention =
        state === "exited" ? null : waiting ? "waiting" : bell ? "bell" : null;
      const exit = state === "exited" ? exitOf(recorded, status, signal) : null;
      // The resume failed and the fallback's conversation started afresh. A resume that ran,
      // then failed, reported "resume", and its fallback never started (#150).
      const conversationNotFound = fellBack === "1" && source === "startup";
      const limitedAt = numberOrNull(limited);
      held.set(id, {
        state,
        attention,
        // A pane its hooks haven't marked yet, as while its Claude Code starts, reads as
        // Working while it runs (ADR 0059).
        turn: state === "exited" ? null : working === "0" ? "yours" : "working",
        conversation,
        transcript: transcript.join(" "),
        exit,
        conversationNotFound,
        nudges: Number(nudges) || 0,
        compactions: Number(compactions) || 0,
        ...readStatus(statusJson, statusAt),
        limitedAt: limitedAt === null ? null : limitedAt * 1000,
        limitedNudges: numberOrNull(limitedNudges),
        promptTyped:
          state === "running" && numberOrNull(typedNudges) === (Number(nudges) || 0),
      });
    }
    return held;
  }

  /**
   * The id of Session `id`'s first pane, where Claude Code runs, or undefined once it has gone.
   * Any pane the Owner splits off comes after it.
   */
  async firstPane(id: string): Promise<string | undefined> {
    try {
      const out = await this.run([
        "list-panes",
        "-s",
        "-t",
        this.sessionTarget(id),
        "-F",
        "#{pane_id}",
      ]);
      return out.split("\n")[0] || undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * Sets the Session's window to `cols` by `rows`. Windows are sized manually (ADR 0023), so
   * this is the only thing that changes one: a tmux client attaching, resizing or leaving
   * never does.
   */
  async resizeWindow(id: string, size: TerminalSize): Promise<void> {
    try {
      await this.run([
        "resize-window",
        "-t",
        this.paneTarget(id),
        "-x",
        String(size.cols),
        "-y",
        String(size.rows),
      ]);
    } catch {
      // The Session has gone.
    }
  }

  /**
   * Ends Waiting on `pane`, when the Owner types into its Session: no hook fires when the Owner
   * denies a tool (#5). One tmux call; a pane not Waiting is left as it is.
   */
  async endWaiting(pane: string): Promise<void> {
    try {
      await this.run(["set-option", "-p", "-u", "-t", pane, WAITING_OPTION]);
    } catch {
      // The Session has gone.
    }
  }

  /**
   * Ends the turn on `pane`, when the Owner interrupts its Claude Code: an interrupt fires no
   * hook at the pinned Claude Code (#354, ADR 0059). One tmux call.
   */
  async endTurn(pane: string): Promise<void> {
    try {
      await this.run(["set-option", "-p", "-t", pane, WORKING_OPTION, "0"]);
    } catch {
      // The Session has gone.
    }
  }

  /**
   * The conversation and transcript file Session `id`'s Claude Code last reported, as its hook
   * set them on its first pane, unchecked; undefined once the Session has gone.
   */
  async reported(id: string): Promise<ReportedConversation | undefined> {
    try {
      const out = await this.run([
        "display-message",
        "-p",
        "-t",
        this.paneTarget(id),
        `#{${CONVERSATION_OPTION}}\t#{${TRANSCRIPT_OPTION}}`,
      ]);
      const [conversation = "", transcript = ""] = out.replace(/\n$/, "").split("\t");
      return { conversation, transcript };
    } catch {
      return undefined;
    }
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
   * Enter after it (ADR-0006). A Prompt k-factory types is marked as waiting (ticket 668); the
   * Owner's own draft, carried to the Terminal view, is not.
   */
  async typePrompt(id: string, text: string, { draft = false } = {}): Promise<void> {
    if (draft) return this.paste(id, text);
    await this.paste(id, text, [
      // The count as the text goes in: a message sent later moves it on (ticket 668).
      [
        "set-option",
        "-p",
        "-t",
        this.paneTarget(id),
        "-F",
        TYPED_NUDGES_OPTION,
        `0#{${NUDGES_OPTION}}`,
      ],
    ]);
  }

  /** Pastes `text` into the Session's program as one paste, line breaks kept, then runs `after`. */
  private async paste(id: string, text: string, after: string[][] = []): Promise<void> {
    const buffer = `${PREFIX}prompt-${id}`;
    await this.run(
      ["set-buffer", "-b", buffer, "--", text],
      ["paste-buffer", "-p", "-r", "-d", "-b", buffer, "-t", this.paneTarget(id)],
      ...after,
    );
  }

  /**
   * Sends `text` to the Session's program as the Owner's message (ticket 144): the same paste
   * as `typePrompt`, line breaks kept, then Enter as a key of its own, so the paste has ended
   * before Enter arrives and Enter sends it rather than joining it.
   */
  async sendMessage(id: string, text: string): Promise<void> {
    await this.paste(id, text);
    await this.run(["send-keys", "-t", this.paneTarget(id), "Enter"]);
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

/**
 * How Claude Code ended: the status the launcher recorded, else tmux's. A shell reports a
 * signal as 128 plus its number, so a status above 128 is read as that signal.
 */
function exitOf(
  recorded: string | undefined,
  status: string | undefined,
  signal: string | undefined,
): ExitStatus {
  const code = numberOrNull(recorded) ?? numberOrNull(status);
  if (code === null) return { code: null, signal: numberOrNull(signal) };
  return code > 128 ? { code: null, signal: code - 128 } : { code, signal: null };
}

/** A number tmux printed, or null for the empty string it prints when there is none. */
function numberOrNull(text: string | undefined): number | null {
  return text ? Number(text) : null;
}
