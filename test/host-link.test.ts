import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { HEARTBEAT_MS } from "../src/shared/api.ts";
import {
  HOST_SILENCE_MS,
  type HostStatus,
  type HostStream,
  keepHostLink,
} from "../web/src/hostLink.ts";

/**
 * Ticket 171: a Device knows whether it can reach the Host. A state read that fails or an event
 * stream that drops makes the Host unreachable, keeping when the state shown was read; the
 * stream comes back by itself, with backoff, at once on a wake or a Retry. A stream that stays
 * open but falls silent, missing its heartbeats, counts as dropped (ADR 0040).
 */

class FakeStream implements HostStream {
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;
  readonly changed: () => void;
  readonly heard: () => void;
  constructor(changed: () => void, heard: () => void) {
    this.changed = changed;
    this.heard = heard;
  }
  close() {
    this.closed = true;
  }
  /** Opens, and says the state changed, as the server does for every new stream. */
  opens() {
    this.onopen?.();
    this.changed();
  }
  drops() {
    this.onerror?.();
  }
  /** Says the Host is still there, as the server does at a fixed interval. */
  beats() {
    this.heard?.();
  }
}

let streams: FakeStream[];
let statuses: HostStatus[];
let reads: Array<{ ok(): Promise<void>; fail(): Promise<void> }>;
let wake: (() => void) | undefined;
const latest = () => streams.at(-1) as FakeStream;
const last = () => statuses.at(-1);

function link() {
  return keepHostLink({
    open: (changed, heard) => {
      const stream = new FakeStream(changed, heard);
      streams.push(stream);
      return stream;
    },
    read: () =>
      new Promise<void>((resolve, reject) => {
        reads.push({
          ok: async () => {
            resolve();
            await Promise.resolve();
          },
          fail: async () => {
            reject(new Error("Can't reach the Host"));
            await Promise.resolve();
            await Promise.resolve();
          },
        });
      }),
    wake: (retry) => {
      wake = retry;
      return () => {
        wake = undefined;
      };
    },
    status: (status) => statuses.push(status),
  });
}

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 });
  streams = [];
  statuses = [];
  reads = [];
  wake = undefined;
});
afterEach(() => {
  vi.useRealTimers();
});

test("each change the stream announces is read, and the read's time kept", async () => {
  link();
  latest().opens();
  vi.advanceTimersByTime(5000);
  await reads[0]?.ok();
  expect(last()).toEqual({ reachable: true, readAt: 1_005_000 });
  latest().changed();
  vi.advanceTimersByTime(1000);
  await reads[1]?.ok();
  expect(last()).toEqual({ reachable: true, readAt: 1_006_000 });
});

test("a dropped stream makes the Host unreachable until a read works again", async () => {
  link();
  latest().opens();
  await reads[0]?.ok();
  for (let beat = 0; beat < 12; beat++) {
    vi.advanceTimersByTime(HEARTBEAT_MS);
    latest().beats();
  }
  latest().drops();
  expect(last()).toEqual({ reachable: false, readAt: 1_000_000 });
  expect(streams[0]?.closed).toBe(true);
  // Retried with the terminal's backoff: half a second, then a second, ...
  vi.advanceTimersByTime(499);
  expect(streams).toHaveLength(1);
  vi.advanceTimersByTime(1);
  expect(streams).toHaveLength(2);
  latest().drops();
  vi.advanceTimersByTime(999);
  expect(streams).toHaveLength(2);
  vi.advanceTimersByTime(1);
  expect(streams).toHaveLength(3);
  // Open isn't enough: the Host is back once its state has been read.
  latest().opens();
  expect(last()?.reachable).toBe(false);
  await reads[1]?.ok();
  expect(last()).toEqual({
    reachable: true,
    readAt: 1_000_000 + 12 * HEARTBEAT_MS + 1500,
  });
});

test("a failed read makes the Host unreachable and opens the stream again", async () => {
  link();
  latest().opens();
  await reads[0]?.ok();
  latest().changed();
  await reads[1]?.fail();
  expect(last()).toEqual({ reachable: false, readAt: 1_000_000 });
  expect(streams[0]?.closed).toBe(true);
  vi.advanceTimersByTime(500);
  expect(streams).toHaveLength(2);
  latest().opens();
  await reads[2]?.ok();
  expect(last()?.reachable).toBe(true);
});

test("a failed first read has nothing to show, and Retry tries again at once", async () => {
  const host = link();
  latest().opens();
  await reads[0]?.fail();
  expect(last()).toEqual({ reachable: false, readAt: null });
  host.retry();
  expect(streams).toHaveLength(2);
  latest().opens();
  await reads[1]?.ok();
  expect(last()).toEqual({ reachable: true, readAt: 1_000_000 });
});

test("waking the page tries again at once, not after the backoff", () => {
  link();
  for (let n = 0; n < 4; n++) {
    latest().drops();
    vi.runOnlyPendingTimers();
  }
  latest().drops();
  expect(streams).toHaveLength(5);
  wake?.();
  expect(streams).toHaveLength(6);
  // A stream already opening isn't replaced by a second wake.
  wake?.();
  expect(streams).toHaveLength(6);
});

test("closing stops for good", () => {
  const host = link();
  host.close();
  expect(latest().closed).toBe(true);
  latest().drops();
  vi.advanceTimersByTime(10_000);
  expect(streams).toHaveLength(1);
  expect(wake).toBeUndefined();
});

test("a stream that stays open but falls silent counts as losing the Host", async () => {
  link();
  latest().opens();
  await reads[0]?.ok();
  // Heartbeats keep it: however long, the Host is there.
  for (let beat = 0; beat < 10; beat++) {
    vi.advanceTimersByTime(HEARTBEAT_MS);
    latest().beats();
  }
  expect(last()).toEqual({ reachable: true, readAt: 1_000_000 });
  expect(streams).toHaveLength(1);
  // Silence for a few heartbeats' time, and the stream counts as dropped.
  expect(HOST_SILENCE_MS).toBeGreaterThanOrEqual(2 * HEARTBEAT_MS);
  vi.advanceTimersByTime(HOST_SILENCE_MS - 1);
  expect(last()?.reachable).toBe(true);
  vi.advanceTimersByTime(1);
  expect(last()).toEqual({ reachable: false, readAt: 1_000_000 });
  expect(streams[0]?.closed).toBe(true);
  vi.advanceTimersByTime(500);
  expect(streams).toHaveLength(2);
  latest().opens();
  await reads[1]?.ok();
  expect(last()?.reachable).toBe(true);
});

test("a stream that never opens counts as losing the Host too", () => {
  link();
  vi.advanceTimersByTime(HOST_SILENCE_MS);
  expect(last()?.reachable).toBe(false);
  expect(streams[0]?.closed).toBe(true);
});
