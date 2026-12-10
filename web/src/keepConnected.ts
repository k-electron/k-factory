/**
 * Keeps a terminal's socket connected for as long as its Session is shown (#51): a dropped
 * socket is retried with backoff, at once when the page wakes, and what is sent meanwhile is
 * kept and sent in order once a socket opens. No DOM and no xterm.js, so it is unit-tested.
 * From k-bench's `terminalConnection.ts`, except that input is kept through a retry rather
 * than dropped: a Grill reply typed as the phone wakes shouldn't vanish.
 */
import { TERMINAL_SESSION_ENDED } from "../../src/shared/api.ts";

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
}

export interface KeptConnection {
  /** Sends `data` now if a socket is open, else once one opens, after anything sent earlier. */
  send(data: string): void;
  /** Whether a socket is open now, so something sent goes straight out rather than waiting. */
  connected(): boolean;
  /** Disconnects for good. */
  close(): void;
}

export function keepConnected(options: KeepConnectedOptions): KeptConnection {
  let socket: ReconnectingSocket | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let attempts = 0;
  let reconnecting = false;
  let stopped = false;
  const queued: string[] = [];

  const setReconnecting = (on: boolean) => {
    if (reconnecting === on) return;
    reconnecting = on;
    options.reconnecting(on);
  };

  const connect = () => {
    clearTimeout(retry);
    retry = undefined;
    let first = true;
    const ws = options.open();
    socket = ws;
    ws.onopen = () => {
      setReconnecting(false);
      for (const data of queued.splice(0)) ws.send(data);
    };
    ws.onmessage = (event: { data: unknown }) => {
      if (socket !== ws) return;
      // A socket counts as working once the Session draws: one the server closes straight
      // after opening (the Host restarting) keeps the backoff growing.
      if (first) attempts = 0;
      options.output(String(event.data), first);
      first = false;
    };
    ws.onclose = (event: { code: number }) => {
      if (stopped || socket !== ws) return;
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

  // Only while a retry waits: a socket already opening or open is left to finish.
  const unsubscribeWake = options.wake?.(() => {
    if (!stopped && retry !== undefined) connect();
  });

  const stop = () => {
    stopped = true;
    clearTimeout(retry);
    retry = undefined;
    unsubscribeWake?.();
  };

  connect();

  return {
    send(data) {
      if (stopped) return;
      if (socket?.readyState === OPEN && queued.length === 0) socket.send(data);
      else queued.push(data);
    },
    connected() {
      return !stopped && socket?.readyState === OPEN;
    },
    close() {
      stop();
      socket?.close();
    },
  };
}
