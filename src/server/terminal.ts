/**
 * The terminal WebSocket: one per terminal open on a Device, each a tmux client attached
 * to its Session under node-pty. Closing the socket detaches the client; the Session runs on.
 * An Exited Session is shown as a copy of its pane instead, scrollback included: tmux redraws
 * a dead pane badly when a new client resizes it, and there is nothing left to type into.
 */
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { spawn } from "node-pty";
import { type RawData, WebSocketServer } from "ws";
import {
  TERMINAL_PATH,
  TERMINAL_SESSION_ENDED,
  type TerminalClientMessage,
  type TerminalSize,
} from "../shared/api.ts";
import type { TmuxDriver } from "./tmux.ts";

/** One open terminal on a Session, at the size its Device shows: a possible Holder. */
interface OpenTerminal {
  size: TerminalSize;
}

export class TerminalSockets {
  private readonly wss = new WebSocketServer({ noServer: true });
  private readonly tmux: TmuxDriver;
  /**
   * Per Session, its Holder: the terminal that last claimed it, while it is still open.
   * A Session whose holder left has none, and keeps its size (ADR 0023).
   */
  private readonly holders = new Map<string, OpenTerminal>();
  /** Per Session with window resizes under way, the last of them. They run in order. */
  private readonly windowResizes = new Map<string, Promise<void>>();

  constructor(tmux: TmuxDriver) {
    this.tmux = tmux;
  }

  /** The Session a terminal upgrade asks for, or undefined when it is not one. */
  static match(
    request: IncomingMessage,
  ): { sessionId: string; cols: number; rows: number } | undefined {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (!url.pathname.startsWith(TERMINAL_PATH)) return undefined;
    const sessionId = url.pathname.slice(TERMINAL_PATH.length);
    if (!/^[0-9a-f-]{36}$/.test(sessionId)) return undefined;
    return {
      sessionId,
      cols: clamp(Number(url.searchParams.get("cols")), 80),
      rows: clamp(Number(url.searchParams.get("rows")), 24),
    };
  }

  handleUpgrade(
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
    target: { sessionId: string; cols: number; rows: number },
  ): void {
    this.wss.handleUpgrade(request, socket, head, async (ws) => {
      // A reconnecting terminal sends what was typed while it was down the moment it opens
      // (#51). Keep it until tmux has attached: it must find the Session first, and until
      // tmux puts its pty in raw mode, the line discipline would turn ^U and Enter into
      // line editing. tmux's first output says it has.
      const early: RawData[] = [];
      const keepEarly = (raw: RawData) => early.push(raw);
      ws.on("message", keepEarly);
      const state = (await this.tmux.sessionStates()).get(target.sessionId);
      // The Device went away while the Session was looked up: attaching now would leave a
      // tmux client nobody closes.
      if (ws.readyState !== ws.OPEN) return;
      if (state === undefined) {
        ws.close(TERMINAL_SESSION_ENDED, "Session ended");
        return;
      }
      if (state === "exited") {
        // Its tmux session can go between the two reads (a Close, a Carry on that replaces
        // it): then it has ended, as a Session not found has (issue 570).
        const screen = await this.tmux.capture(target.sessionId).catch(() => undefined);
        if (screen === undefined) {
          ws.close(TERMINAL_SESSION_ENDED, "Session ended");
          return;
        }
        ws.send(screen);
        ws.on("error", () => ws.terminate());
        return;
      }
      const terminal: OpenTerminal = { size: { cols: target.cols, rows: target.rows } };
      const holds = () => this.holders.get(target.sessionId) === terminal;
      const claim = () => {
        this.holders.set(target.sessionId, terminal);
        return this.sizeWindow(target.sessionId);
      };
      // What reaches Claude Code, in order. Keys that turn the Session to this terminal wait
      // for its window to take this terminal's size, at most half a second, so Claude Code
      // reads them at the size it will draw at (from k-bench's 9520c0a).
      let writes = Promise.resolve();
      const write = (data: string, first?: Promise<void>) => {
        writes = writes
          .then(() => first && Promise.race([first, delay(CLAIM_WAIT_MS)]))
          .then(() => pty.write(data));
      };
      const pty = spawn("tmux", this.tmux.attachArgs(target.sessionId), {
        name: "xterm-256color",
        cols: target.cols,
        rows: target.rows,
        env: { ...this.tmux.env(), TERM: "xterm-256color" } as Record<string, string>,
      });
      // Claude Code's pane, where the hooks mark Waiting, even once the Owner splits another.
      const claudePane = this.tmux.firstPane(target.sessionId);
      const endWaiting = oneAtATime(async () => {
        const pane = await claudePane;
        if (pane) await this.tmux.endWaiting(pane);
      });
      const onMessage = (raw: RawData) => {
        const message = decode(raw.toString());
        if (message?.type === "input") {
          // The Owner's own key ends Waiting, since a denied tool fires no hook, and turns the
          // Session to this terminal. Scrolling, and what the terminal answered by itself,
          // aren't the Owner answering (#5, #52).
          const owners = !message.automatic && !isOnlyMouseReports(message.data);
          write(message.data, owners && !holds() ? claim() : undefined);
          if (owners) endWaiting();
        } else if (message?.type === "resize") {
          terminal.size = {
            cols: clamp(message.cols, 80),
            rows: clamp(message.rows, 24),
          };
          pty.resize(terminal.size.cols, terminal.size.rows);
          if (holds()) void this.sizeWindow(target.sessionId);
        } else if (message?.type === "claim") {
          void claim();
        } else if (message?.type === "release") {
          if (holds()) this.holders.delete(target.sessionId);
        }
      };
      let attached = false;
      pty.onData((data) => {
        if (!attached) {
          attached = true;
          ws.off("message", keepEarly);
          for (const raw of early.splice(0)) onMessage(raw);
          ws.on("message", onMessage);
        }
        if (ws.readyState === ws.OPEN) ws.send(data);
      });
      pty.onExit(() => {
        if (ws.readyState === ws.OPEN) ws.close(TERMINAL_SESSION_ENDED, "Session ended");
      });
      ws.on("close", () => {
        pty.kill();
        // The Session keeps the size it had: a terminal leaving never resizes it.
        if (holds()) this.holders.delete(target.sessionId);
      });
      ws.on("error", () => ws.terminate());
    });
  }

  /**
   * Resizes the Session's window to its holder's size, after any resize already under way, and
   * resolves once it has. Each reads the holder's size as it runs, so a run of them ends on
   * the newest.
   */
  private sizeWindow(sessionId: string): Promise<void> {
    const resize = (this.windowResizes.get(sessionId) ?? Promise.resolve()).then(
      async () => {
        const holder = this.holders.get(sessionId);
        if (holder) await this.tmux.resizeWindow(sessionId, holder.size);
      },
    );
    this.windowResizes.set(sessionId, resize);
    void resize.then(() => {
      if (this.windowResizes.get(sessionId) === resize)
        this.windowResizes.delete(sessionId);
    });
    return resize;
  }

  closeAll(): void {
    for (const client of this.wss.clients) client.terminate();
  }
}

/**
 * Whether `data` is nothing but mouse reports: what xterm.js sends for a click, a drag or the
 * wheel once tmux asks for the mouse, as SGR (`ESC[<b;x;yM`) or legacy (`ESC[M` and three
 * bytes, none of them ESC). From k-bench.
 */
function isOnlyMouseReports(data: string): boolean {
  const [before, ...reports] = data.split("\x1b");
  return (
    before === "" &&
    reports.length > 0 &&
    reports.every(
      (report) => /^\[<\d+;\d+;\d+[Mm]$/.test(report) || /^\[M.{3}$/su.test(report),
    )
  );
}

/**
 * Runs `task` now, or once more after the run in flight, however many calls came meanwhile:
 * a burst of keys costs at most two tmux calls, and the last key is always followed by one.
 */
function oneAtATime(task: () => Promise<void>): () => void {
  let running = false;
  let again = false;
  const run = async () => {
    running = true;
    do {
      again = false;
      await task();
    } while (again);
    running = false;
  };
  return () => {
    if (running) again = true;
    else void run();
  };
}

/** The longest keys that claim a Session wait for its window to take their terminal's size. */
const CLAIM_WAIT_MS = 500;

const delay = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

function clamp(value: number, fallback: number): number {
  return Number.isInteger(value) && value >= 2 && value <= 1000 ? value : fallback;
}

function decode(text: string): TerminalClientMessage | undefined {
  try {
    const message = JSON.parse(text) as TerminalClientMessage;
    if (message.type === "input" && typeof message.data === "string") return message;
    if (
      message.type === "resize" ||
      message.type === "claim" ||
      message.type === "release"
    )
      return message;
  } catch {
    // Not a message.
  }
  return undefined;
}
