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
  /** A message of the server's own, `ack` or `pong`: a binary frame, as the server sends it. */
  answers(message: object) {
    this.onmessage?.({ data: new TextEncoder().encode(JSON.stringify(message)).buffer });
  }
  /** What this socket sent, read back as messages. */
  messages(): Record<string, unknown>[] {
    return this.sent.map((data) => JSON.parse(data));
  }
}

/** The Owner's keys a socket sent: their data and number. */
const keysSent = (socket: FakeSocket) =>
  socket
    .messages()
    .filter((m) => m.type === "input")
    .map((m) => `${m.data}${m.seq === undefined ? "" : `#${m.seq}`}`);

const key = (data: string) => ({ type: "input" as const, data });
const pings = (socket: FakeSocket) =>
  socket.messages().filter((m) => m.type === "ping").length;

let sockets: FakeSocket[];
let events: string[];
let wake: (() => void) | undefined;
let awake: boolean;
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
    awake: () => awake,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  sockets = [];
  events = [];
  wake = undefined;
  awake = true;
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
  terminal.send(key("before it opens"));
  latest().opens();
  terminal.send(key("a"));
  latest().answers({ type: "ack", seq: 2 });
  latest().drops();
  terminal.send(key("b"));
  terminal.send(key("c"));
  vi.advanceTimersByTime(500);
  terminal.send(key("d"));
  latest().opens();
  terminal.send(key("e"));
  expect(sockets.map(keysSent)).toEqual([
    ["before it opens#1", "a#2"],
    ["b#3", "c#4", "d#5", "e#6"],
  ]);
});

test("the Owner's keys are kept until acknowledged, and sent again in order on the next socket, never one acknowledged (ticket 392)", () => {
  const terminal = connection();
  latest().opens();
  terminal.send(key("a"));
  terminal.send(key("b"));
  terminal.send(key("c"));
  latest().answers({ type: "ack", seq: 1 });
  latest().drops();
  terminal.send(key("d"));
  vi.advanceTimersByTime(500);
  latest().opens();
  expect(keysSent(latest())).toEqual(["b#2", "c#3", "d#4"]);
  latest().answers({ type: "ack", seq: 4 });
  latest().drops();
  vi.advanceTimersByTime(1000);
  latest().opens();
  expect(keysSent(latest())).toEqual([]);
});

test("what the terminal answers by itself, and resizes, aren't numbered or sent again (ticket 392)", () => {
  const terminal = connection();
  latest().opens();
  terminal.send({ type: "input", data: "\x1b[0n", automatic: true });
  terminal.send({ type: "resize", cols: 80, rows: 24 });
  expect(latest().messages()).toEqual([
    { type: "input", data: "\x1b[0n", automatic: true },
    { type: "resize", cols: 80, rows: 24 },
  ]);
  latest().drops();
  vi.advanceTimersByTime(500);
  latest().opens();
  expect(latest().sent).toEqual([]);
});

test("acknowledgements and pongs aren't output, and don't take the first output's place (ticket 392)", () => {
  connection();
  latest().opens();
  latest().answers({ type: "pong" });
  latest().answers({ type: "ack", seq: 0 });
  latest().says("screen");
  expect(events).toEqual(["new screen"]);
});

test("waking asks an open socket whether it is alive; one that doesn't answer in 3 s is left, and a new one opens at once with the kept keys (ticket 392)", () => {
  const terminal = connection();
  latest().opens();
  latest().says("screen");
  terminal.send(key("a"));
  latest().answers({ type: "ack", seq: 1 });
  const dead = latest();
  wake?.();
  expect(pings(dead)).toBe(1);
  terminal.send(key("b"));
  vi.advanceTimersByTime(2999);
  expect(sockets).toHaveLength(1);
  vi.advanceTimersByTime(1);
  expect(sockets).toHaveLength(2);
  expect(events).toEqual(["new screen", "reconnecting"]);
  expect(dead.readyState).toBe(CLOSED);
  // The dead socket closing late changes nothing.
  dead.drops();
  expect(sockets).toHaveLength(2);
  latest().opens();
  expect(keysSent(latest())).toEqual(["b#2"]);
  expect(events).toEqual(["new screen", "reconnecting", "connected"]);
});

test("any answer within 3 s keeps the socket (ticket 392)", () => {
  connection();
  latest().opens();
  latest().says("screen");
  wake?.();
  vi.advanceTimersByTime(2000);
  latest().answers({ type: "pong" });
  vi.advanceTimersByTime(2500);
  expect(sockets).toHaveLength(1);
  wake?.();
  vi.advanceTimersByTime(2000);
  latest().says("more output");
  vi.advanceTimersByTime(2500);
  expect(sockets).toHaveLength(1);
});

test("an Owner's key that isn't acknowledged in 3 s starts the same wait (ticket 392)", () => {
  const terminal = connection();
  latest().opens();
  latest().says("screen");
  terminal.send(key("a"));
  vi.advanceTimersByTime(1000);
  latest().answers({ type: "ack", seq: 1 });
  vi.advanceTimersByTime(4000);
  expect(sockets).toHaveLength(1);
  terminal.send(key("b"));
  vi.advanceTimersByTime(3000);
  expect(sockets).toHaveLength(2);
  latest().opens();
  expect(keysSent(latest())).toEqual(["b#2"]);
});

test("a visible page asks every 5 s the server has been quiet; a hidden one doesn't (ticket 392)", () => {
  connection();
  latest().opens();
  latest().says("screen");
  vi.advanceTimersByTime(4999);
  expect(pings(latest())).toBe(0);
  vi.advanceTimersByTime(1);
  expect(pings(latest())).toBe(1);
  latest().answers({ type: "pong" });
  vi.advanceTimersByTime(5000);
  expect(pings(latest())).toBe(2);
  latest().answers({ type: "pong" });
  awake = false;
  vi.advanceTimersByTime(30_000);
  expect(pings(latest())).toBe(2);
  expect(sockets).toHaveLength(1);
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
