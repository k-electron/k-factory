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
  type TerminalServerMessage,
  type TerminalSize,
} from "../shared/api.ts";
import type { TmuxDriver } from "./tmux.ts";

/** One open terminal on a Session, at the size its Device shows: a possible Holder. */
interface OpenTerminal {
  size: TerminalSize;
}

/** What a terminal socket asks for: its Session, its size, and the terminal on a page it is. */
export interface TerminalTarget {
  sessionId: string;
  cols: number;
  rows: number;
  /** The terminal on a page, the same for each of its sockets; absent from an older page. */
  client?: string;
}

/** The Owner's keys that interrupt Claude Code's turn when typed alone: Escape and Ctrl+C. */
const INTERRUPTS = new Set(["\x1b", "\x03"]);

/** How long the server remembers a terminal's last key after its last socket, and how many. */
const KEPT_CLIENT_MS = 60 * 60 * 1000;
const KEPT_CLIENTS = 500;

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
  /**
   * Per Session and terminal on a page, the highest of its keys taken and when it was last
   * heard from, oldest first: a key it sends again on a new socket isn't typed twice (ticket
   * 392, ADR 0058).
   */
  private readonly taken = new Map<string, { seq: number; at: number }>();

  constructor(tmux: TmuxDriver) {
    this.tmux = tmux;
  }

  /** The Session a terminal upgrade asks for, or undefined when it is not one. */
  static match(request: IncomingMessage): TerminalTarget | undefined {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (!url.pathname.startsWith(TERMINAL_PATH)) return undefined;
    const sessionId = url.pathname.slice(TERMINAL_PATH.length);
    if (!/^[0-9a-f-]{36}$/.test(sessionId)) return undefined;
    const client = url.searchParams.get("client") ?? "";
    return {
      sessionId,
      cols: clamp(Number(url.searchParams.get("cols")), 80),
      rows: clamp(Number(url.searchParams.get("rows")), 24),
      ...(/^[\w-]{8,64}$/.test(client) ? { client } : {}),
    };
  }

  handleUpgrade(
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
    target: TerminalTarget,
  ): void {
    this.wss.handleUpgrade(request, socket, head, async (ws) => {
      // A ping is answered at once, whatever the socket is doing: a slow attach isn't a dead
      // socket (ticket 392).
      const say = (message: TerminalServerMessage) => {
        if (ws.readyState === ws.OPEN) ws.send(Buffer.from(JSON.stringify(message)));
      };
      ws.on("message", (raw: RawData) => {
        if (decode(raw.toString())?.type === "ping") say({ type: "pong" });
      });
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
      const write = (data: string, first?: Promise<void>, seq?: number) => {
        writes = writes
          .then(() => first && Promise.race([first, delay(CLAIM_WAIT_MS)]))
          .then(() => {
            pty.write(data);
            if (seq !== undefined) say({ type: "ack", seq });
          });
      };
      const client = target.client && `${target.sessionId} ${target.client}`;
      if (client) this.forgetOldClients();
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
      const endTurn = oneAtATime(async () => {
        const pane = await claudePane;
        if (pane) await this.tmux.endTurn(pane);
      });
      const onMessage = (raw: RawData) => {
        const message = decode(raw.toString());
        if (message?.type === "input") {
          // A key this terminal sent before, on a socket whose acknowledgement was lost, was
          // taken then: it is acknowledged again, not typed twice (ticket 392).
          const seq = message.seq;
          if (client && seq !== undefined) {
            const last = this.taken.get(client)?.seq ?? 0;
            this.taken.delete(client);
            this.taken.set(client, { seq: Math.max(last, seq), at: Date.now() });
            if (seq <= last) {
              say({ type: "ack", seq: last });
              return;
            }
          }
          // The Owner's own key ends Waiting, since a denied tool fires no hook, and turns the
          // Session to this terminal. Scrolling, and what the terminal answered by itself,
          // aren't the Owner answering (#5, #52).
          const owners = !message.automatic && !isOnlyMouseReports(message.data);
          write(message.data, owners && !holds() ? claim() : undefined, seq);
          if (owners) endWaiting();
          // Escape or Ctrl+C alone interrupts Claude Code's turn, which fires no hook (#354).
          if (owners && INTERRUPTS.has(message.data)) endTurn();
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
        // Keys this socket took are typed before its tmux client goes, so a key taken is a key
        // typed, even when no acknowledgement can reach the page any more (ticket 392). A write
        // only puts the key in the pty: the client is given a moment to pass it on to tmux.
        const kill = () => setTimeout(() => pty.kill(), PASS_ON_MS);
        void writes.then(kill, kill);
        const kept = client && this.taken.get(client);
        if (kept) kept.at = Date.now();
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

  /** Forgets terminals not heard from for an hour, and the oldest beyond 500. */
  private forgetOldClients(): void {
    const now = Date.now();
    for (const [client, { at }] of this.taken) {
      if (now - at > KEPT_CLIENT_MS || this.taken.size > KEPT_CLIENTS)
        this.taken.delete(client);
      else break;
    }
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

/** How long a closed socket's tmux client stays, to pass on the last keys written to it. */
const PASS_ON_MS = 250;

/** The longest keys that claim a Session wait for its window to take their terminal's size. */
const CLAIM_WAIT_MS = 500;

const delay = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

function clamp(value: number, fallback: number): number {
  return Number.isInteger(value) && value >= 2 && value <= 1000 ? value : fallback;
}

function decode(text: string): TerminalClientMessage | undefined {
  try {
    const message = JSON.parse(text) as TerminalClientMessage;
    if (message.type === "input" && typeof message.data === "string") {
      // A key's number is a whole number from 1; any other is no number at all.
      const { seq } = message;
      if (seq !== undefined && !(Number.isSafeInteger(seq) && seq > 0))
        delete message.seq;
      return message;
    }
    if (
      message.type === "resize" ||
      message.type === "claim" ||
      message.type === "release" ||
      message.type === "ping"
    )
      return message;
  } catch {
    // Not a message.
  }
  return undefined;
}
