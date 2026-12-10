import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { TERMINAL_SESSION_ENDED } from "../src/shared/api.ts";
import {
  keepConnected,
  type ReconnectingSocket,
  retryDelay,
} from "../web/src/keepConnected.ts";

/** #51: the terminal's socket comes back by itself, and nothing typed meanwhile is lost. */

const CONNECTING = 0;
const OPEN = 1;
const CLOSED = 3;

class FakeSocket implements ReconnectingSocket {
  readyState = CONNECTING;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  send(data: string) {
    if (this.readyState !== OPEN) throw new Error("not open");
    this.sent.push(data);
  }
  close() {
    this.readyState = CLOSED;
  }
  opens() {
    this.readyState = OPEN;
    this.onopen?.();
  }
  drops(code = 1006) {
    this.readyState = CLOSED;
    this.onclose?.({ code });
  }
  says(data: string) {
    this.onmessage?.({ data });
  }
}

let sockets: FakeSocket[];
let events: string[];
let wake: (() => void) | undefined;
const latest = () => sockets.at(-1) as FakeSocket;

function connection() {
  return keepConnected({
    open: () => {
      const socket = new FakeSocket();
      sockets.push(socket);
      return socket;
    },
    wake: (retry) => {
      wake = retry;
      return () => {
        wake = undefined;
      };
    },
    output: (data, replacesScreen) =>
      events.push(`${replacesScreen ? "new " : ""}${data}`),
    reconnecting: (on) => events.push(on ? "reconnecting" : "connected"),
    ended: () => events.push("ended"),
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  sockets = [];
  events = [];
  wake = undefined;
});
afterEach(() => {
  vi.useRealTimers();
});

test("retries back off from half a second to five", () => {
  expect([0, 1, 2, 3, 4, 5, 9].map(retryDelay)).toEqual([
    500, 1000, 2000, 4000, 5000, 5000, 5000,
  ]);
});

test("a dropped socket is retried with backoff, and one that works resets it", () => {
  connection();
  latest().opens();
  latest().drops();
  expect(events).toEqual(["reconnecting"]);
  vi.advanceTimersByTime(499);
  expect(sockets).toHaveLength(1);
  vi.advanceTimersByTime(1);
  expect(sockets).toHaveLength(2);
  latest().drops();
  vi.advanceTimersByTime(999);
  expect(sockets).toHaveLength(2);
  vi.advanceTimersByTime(1);
  expect(sockets).toHaveLength(3);
  latest().opens();
  latest().says("screen");
  expect(events).toEqual(["reconnecting", "connected", "new screen"]);
  latest().drops();
  vi.advanceTimersByTime(500);
  expect(sockets).toHaveLength(4);
});

test("a socket the server closes before anything arrives doesn't reset the backoff", () => {
  connection();
  latest().opens();
  latest().says("screen");
  for (const wait of [500, 1000, 2000]) {
    latest().drops();
    vi.advanceTimersByTime(wait - 1);
    const before = sockets.length;
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(before + 1);
    latest().opens();
  }
});

test("what is sent while disconnected goes once, in order, when the socket opens", () => {
  const terminal = connection();
  terminal.send("before it opens");
  latest().opens();
  terminal.send("a");
  latest().drops();
  terminal.send("b");
  terminal.send("c");
  vi.advanceTimersByTime(500);
  terminal.send("d");
  latest().opens();
  terminal.send("e");
  expect(sockets.flatMap((socket) => socket.sent)).toEqual([
    "before it opens",
    "a",
    "b",
    "c",
    "d",
    "e",
  ]);
});

test("waking the page retries at once, not after the backoff", () => {
  connection();
  latest().opens();
  for (let n = 0; n < 4; n++) {
    latest().drops();
    vi.runOnlyPendingTimers();
  }
  latest().drops();
  expect(sockets).toHaveLength(5);
  wake?.();
  expect(sockets).toHaveLength(6);
  // A socket already opening isn't replaced by a second wake.
  wake?.();
  expect(sockets).toHaveLength(6);
});

test("the first output of each socket replaces the screen", () => {
  connection();
  latest().opens();
  latest().says("one");
  latest().says("two");
  latest().drops();
  vi.advanceTimersByTime(500);
  latest().opens();
  latest().says("three");
  expect(events.filter((e) => !["reconnecting", "connected"].includes(e))).toEqual([
    "new one",
    "two",
    "new three",
  ]);
});

test("an ended Session is never retried, and close stops for good", () => {
  connection();
  latest().opens();
  latest().drops(TERMINAL_SESSION_ENDED);
  vi.advanceTimersByTime(10_000);
  wake?.();
  expect(sockets).toHaveLength(1);
  expect(events).toEqual(["ended"]);

  sockets = [];
  const terminal = connection();
  latest().opens();
  terminal.close();
  latest().drops();
  vi.advanceTimersByTime(10_000);
  expect(sockets).toHaveLength(1);
  expect(wake).toBeUndefined();
});

test("it says whether a socket is open now", () => {
  const terminal = connection();
  expect(terminal.connected()).toBe(false);
  latest().opens();
  expect(terminal.connected()).toBe(true);
  latest().drops();
  expect(terminal.connected()).toBe(false);
});
