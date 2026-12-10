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
} from "../shared/api.ts";
import type { TmuxDriver } from "./tmux.ts";

export class TerminalSockets {
  private readonly wss = new WebSocketServer({ noServer: true });
  private readonly tmux: TmuxDriver;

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
        ws.send(await this.tmux.capture(target.sessionId));
        ws.on("error", () => ws.terminate());
        return;
      }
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
          pty.write(message.data);
          // The Owner's own key ends Waiting, since a denied tool fires no hook. Scrolling, and
          // what the terminal answered by itself, aren't the Owner answering (#5).
          if (!message.automatic && !isOnlyMouseReports(message.data)) endWaiting();
        } else if (message?.type === "resize") {
          pty.resize(clamp(message.cols, 80), clamp(message.rows, 24));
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
      ws.on("close", () => pty.kill());
      ws.on("error", () => ws.terminate());
    });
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

function clamp(value: number, fallback: number): number {
  return Number.isInteger(value) && value >= 2 && value <= 1000 ? value : fallback;
}

function decode(text: string): TerminalClientMessage | undefined {
  try {
    const message = JSON.parse(text) as TerminalClientMessage;
    if (message.type === "input" && typeof message.data === "string") return message;
    if (message.type === "resize") return message;
  } catch {
    // Not a message.
  }
  return undefined;
}
