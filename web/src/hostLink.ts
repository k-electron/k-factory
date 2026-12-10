/**
 * Whether a Device can reach k-factory on the Host (ticket 171, design language §3.2). The
 * state is read whenever the event stream says it changed; a read that fails or a stream that
 * drops makes the Host unreachable, and so does a stream that says nothing, not even its
 * heartbeat, for HOST_SILENCE_MS. The time of the last good read says how old the page's data
 * is. The stream is opened again with the terminal's backoff, and at once on a wake or a
 * Retry; the server announces a change to every new stream, so the state is read again as it
 * opens. No DOM and no React, so it is unit-tested.
 */
import { HEARTBEAT_MS } from "../../src/shared/api.ts";
import { retryDelay } from "./keepConnected.ts";

/**
 * How long the stream may say nothing, heartbeats included, before it counts as dropped: a few
 * heartbeats' time, so one late beat doesn't lose the Host (ADR 0040).
 */
export const HOST_SILENCE_MS = 3 * HEARTBEAT_MS;

export interface HostStatus {
  /** The Host can't be reached: a state read failed, or the event stream dropped or fell silent. */
  lost: boolean;
  /** When the state shown was read, or null before the first good read. */
  readAt: number | null;
}

/** How things stand before anything is known: the Host taken as there, nothing read yet. */
export const HOST_FOUND: HostStatus = { lost: false, readAt: null };

/** The part of an EventSource this uses: the browser's fits, and so does a test's fake. */
export interface HostStream {
  onerror: ((event: never) => void) | null;
  close(): void;
}

export interface HostLinkOptions {
  /**
   * Opens the event stream, calling `changed` for each change it announces and `heard` for
   * anything else it says, its heartbeat included.
   */
  open(changed: () => void, heard: () => void): HostStream;
  /** Reads the state and shows it; rejects when it can't. */
  read(): Promise<void>;
  /**
   * Subscribes `wake` to what says the page may have missed something (it became visible, or the
   * network came back); returns how to unsubscribe.
   */
  wake(wake: () => void): () => void;
  /** Told each time the status changes. */
  status(status: HostStatus): void;
}

export interface HostLink {
  /** Opens the stream again now, reading the state as it opens. */
  retry(): void;
  /** Stops for good. */
  close(): void;
}

export function keepHostLink(options: HostLinkOptions): HostLink {
  let stream: HostStream | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let silence: ReturnType<typeof setTimeout> | undefined;
  let attempts = 0;
  let stopped = false;
  let latestRead = 0;
  let status = HOST_FOUND;

  const report = (next: HostStatus) => {
    if (next.lost === status.lost && next.readAt === status.readAt) return;
    status = next;
    options.status(status);
  };

  /** The stream or a read failed: unreachable until a read works, trying again after a wait. */
  const lost = () => {
    if (stopped) return;
    clearTimeout(silence);
    stream?.close();
    stream = undefined;
    report({ ...status, lost: true });
    if (timer !== undefined) return;
    timer = setTimeout(connect, retryDelay(attempts));
    attempts += 1;
  };

  const read = (from: HostStream) => {
    const id = ++latestRead;
    options.read().then(
      () => {
        if (stopped || id !== latestRead) return;
        attempts = 0;
        report({ lost: stream !== from, readAt: Date.now() });
      },
      () => {
        if (stopped || id !== latestRead || stream !== from) return;
        lost();
      },
    );
  };

  function connect() {
    clearTimeout(timer);
    timer = undefined;
    stream?.close();
    /** The stream said something: it is still there, for another HOST_SILENCE_MS. */
    const heard = () => {
      if (stream !== opened) return;
      clearTimeout(silence);
      silence = setTimeout(lost, HOST_SILENCE_MS);
    };
    const opened = options.open(() => {
      heard();
      if (stream === opened) read(opened);
    }, heard);
    stream = opened;
    heard();
    opened.onerror = () => {
      if (stream === opened) lost();
    };
  }

  // A wake tries again at once while a retry waits. A stream already opening or open is left
  // to finish, and the state read again, since a page coming back may have missed changes.
  const unsubscribeWake = options.wake(() => {
    if (stopped) return;
    if (timer !== undefined) connect();
    else if (stream) read(stream);
  });

  connect();

  return {
    retry() {
      if (!stopped) connect();
    },
    close() {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(silence);
      timer = undefined;
      unsubscribeWake();
      stream?.close();
    },
  };
}
