/**
 * Keeps a terminal's socket connected for as long as its Session is shown (#51): a dropped
 * socket is retried with backoff, at once when the page wakes, and what is sent meanwhile is
 * kept and sent in order once a socket opens. No DOM and no xterm.js, so it is unit-tested.
 * From k-bench's `terminalConnection.ts`, except that input is kept through a retry rather
 * than dropped: a Grill reply typed as the phone wakes shouldn't vanish.
 *
 * A socket iOS left looking open after a sleep can be dead (ticket 392, ADR 0058): it is asked
 * whether it is alive as the page wakes and every 5 s the server is quiet, and an Owner's key
 * waits for the server's acknowledgement; no answer in 3 s and the socket is left for a new one.
 * The Owner's keys are kept until acknowledged and sent again on each new socket.
 */
import {
  TERMINAL_SESSION_ENDED,
  type TerminalClientMessage,
  type TerminalServerMessage,
} from "../../src/shared/api.ts";

/**
 * The part of a WebSocket this uses: the browser's fits, and so does a test's fake. The
 * handlers take `any` because the browser types each event as its own class; this reads only
 * a message's `data` and a close's `code`.
 */
export interface ReconnectingSocket {
  readonly readyState: number;
  // biome-ignore lint/suspicious/noExplicitAny: see above
  onopen: ((event: any) => void) | null;
  // biome-ignore lint/suspicious/noExplicitAny: see above
  onmessage: ((event: any) => void) | null;
  // biome-ignore lint/suspicious/noExplicitAny: see above
  onclose: ((event: any) => void) | null;
  send(data: string): void;
  close(): void;
}

// WebSocket's open readyState, spelled out so nothing here needs the browser's global.
const OPEN = 1;

const FIRST_RETRY_MS = 500;
const LONGEST_RETRY_MS = 5000;
/** How often a visible page asks a quiet server whether the socket is alive: the Host's beat. */
export const BEAT_MS = 5000;
/** How long a socket has to answer a ping or an Owner's key before it counts as dead. */
export const ANSWER_MS = 3000;

/** How long to wait before retry number `attempt`, counted from 0: doubling, at most 5 s. */
export function retryDelay(attempt: number): number {
  return Math.min(FIRST_RETRY_MS * 2 ** attempt, LONGEST_RETRY_MS);
}

export interface KeepConnectedOptions {
  /** Opens a socket to the Session at the terminal's size now; called again for each retry. */
  open(): ReconnectingSocket;
  /** Subscribes `retry` to what says the network may be back; returns how to unsubscribe. */
  wake?(retry: () => void): () => void;
  /**
   * What the Session sent. `replacesScreen` is true for each socket's first output: tmux
   * redraws the whole screen on every attach, so it replaces what an earlier socket drew.
   */
  output(data: string, replacesScreen: boolean): void;
  /** True once a socket dropped and retries begin; false when one is open again. */
  reconnecting(on: boolean): void;
  /** The Session ended: there is nothing to reconnect to. */
  ended(): void;
  /** Whether the Owner can see the page, so a quiet socket is worth asking; true if left out. */
  awake?(): boolean;
}

export interface KeptConnection {
  /**
   * Sends `message` now if a socket is open, else once one opens, after anything sent earlier.
   * An Owner's key (input not `automatic`) is numbered and kept until the server acknowledges it.
   */
  send(message: TerminalClientMessage): void;
  /** Whether a socket is open now, so something sent goes straight out rather than waiting. */
  connected(): boolean;
  /** Disconnects for good. */
  close(): void;
}

/** A message of the server's own: a binary frame, JSON inside; undefined for output. */
function serverMessage(data: unknown): TerminalServerMessage | undefined {
  if (typeof data === "string") return undefined;
  try {
    const bytes = data instanceof ArrayBuffer ? data : (data as ArrayBufferView);
    return JSON.parse(new TextDecoder().decode(bytes)) as TerminalServerMessage;
  } catch {
    return undefined;
  }
}

export function keepConnected(options: KeepConnectedOptions): KeptConnection {
  let socket: ReconnectingSocket | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let answer: ReturnType<typeof setTimeout> | undefined;
  let attempts = 0;
  let reconnecting = false;
  let stopped = false;
  let heard = Date.now();
  let seq = 0;
  /** The Owner's keys the server hasn't acknowledged, sent or not, in order. */
  let kept: { seq: number; message: string }[] = [];
  /** Everything else sent while no socket was open. */
  const queued: string[] = [];
  const awake = options.awake ?? (() => true);

  const setReconnecting = (on: boolean) => {
    if (reconnecting === on) return;
    reconnecting = on;
    options.reconnecting(on);
  };

  const isOpen = () => socket?.readyState === OPEN;

  /** Gives the open socket 3 s to say anything; until then a second ask changes nothing. */
  const awaitAnswer = () => {
    if (answer !== undefined || !isOpen()) return;
    const asked = socket;
    answer = setTimeout(() => {
      answer = undefined;
      if (!stopped && socket === asked) leave();
    }, ANSWER_MS);
  };

  const ask = () => {
    if (!isOpen()) return;
    socket?.send(JSON.stringify({ type: "ping" } satisfies TerminalClientMessage));
    awaitAnswer();
  };

  /** Leaves a socket that didn't answer: it may never say it closed, so a new one opens now. */
  const leave = () => {
    const dead = socket;
    if (dead) {
      dead.onopen = null;
      dead.onmessage = null;
      dead.onclose = null;
      dead.close();
    }
    setReconnecting(true);
    connect();
  };

  const connect = () => {
    clearTimeout(retry);
    retry = undefined;
    clearTimeout(answer);
    answer = undefined;
    let first = true;
    const ws = options.open();
    socket = ws;
    ws.onopen = () => {
      setReconnecting(false);
      heard = Date.now();
      for (const key of kept) ws.send(key.message);
      for (const data of queued.splice(0)) ws.send(data);
      if (kept.length) awaitAnswer();
    };
    ws.onmessage = (event: { data: unknown }) => {
      if (socket !== ws) return;
      heard = Date.now();
      clearTimeout(answer);
      answer = undefined;
      const message = serverMessage(event.data);
      if (message) {
        if (message.type === "ack") kept = kept.filter((key) => key.seq > message.seq);
        return;
      }
      // A socket counts as working once the Session draws: one the server closes straight
      // after opening (the Host restarting) keeps the backoff growing.
      if (first) attempts = 0;
      options.output(String(event.data), first);
      first = false;
    };
    ws.onclose = (event: { code: number }) => {
      if (stopped || socket !== ws) return;
      clearTimeout(answer);
      answer = undefined;
      if (event.code === TERMINAL_SESSION_ENDED) {
        stop();
        options.ended();
        return;
      }
      setReconnecting(true);
      retry = setTimeout(connect, retryDelay(attempts));
      attempts += 1;
    };
  };

  // A retry waiting goes at once; an open socket is asked whether it is still alive. A socket
  // still opening is left to finish.
  const unsubscribeWake = options.wake?.(() => {
    if (stopped) return;
    if (retry !== undefined) connect();
    else ask();
  });

  // While the page is visible, a server quiet for a beat is asked, checked every second.
  const beat = setInterval(() => {
    if (!stopped && awake() && Date.now() - heard >= BEAT_MS) ask();
  }, 1000);

  const stop = () => {
    stopped = true;
    clearTimeout(retry);
    retry = undefined;
    clearTimeout(answer);
    answer = undefined;
    clearInterval(beat);
    unsubscribeWake?.();
  };

  connect();

  return {
    send(message) {
      if (stopped) return;
      if (message.type === "input" && !message.automatic) {
        seq += 1;
        const key = { seq, message: JSON.stringify({ ...message, seq }) };
        kept.push(key);
        if (isOpen()) {
          socket?.send(key.message);
          awaitAnswer();
        }
        return;
      }
      const data = JSON.stringify(message);
      if (isOpen() && queued.length === 0) socket?.send(data);
      else queued.push(data);
    },
    connected() {
      return !stopped && isOpen();
    },
    close() {
      stop();
      socket?.close();
    },
  };
}
