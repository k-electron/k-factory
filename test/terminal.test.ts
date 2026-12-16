import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { WebSocket } from "ws";
import { TmuxDriver } from "../src/server/tmux.ts";
import { type Idea, TERMINAL_SESSION_ENDED, type Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, LOGIN, pause, startHarness } from "./harness.ts";

let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await h.close();
});

/**
 * Opens a Grill Session and waits until its Claude Code has the Grill's opening prompt, so keys
 * a test types never race that paste (ticket 597).
 */
async function openSession(): Promise<string> {
  const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
    .body;
  const idea = (
    await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title: "T" })
  ).body;
  const grill = (await h.state()).stages[0];
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.id}/moves`,
    {
      to: grill?.id,
    },
  );
  await eventually(() => expect(h.launches()[0]?.pastes).toHaveLength(1));
  return moved.body.sessionId;
}

function connect(
  sessionId: string,
  headers: Record<string, string>,
  size = { cols: 100, rows: 30 },
) {
  const url = `${h.base.replace("http", "ws")}/api/terminal/${sessionId}?cols=${size.cols}&rows=${size.rows}&client=${randomUUID()}`;
  return new WebSocket(url, { headers });
}

test("the terminal shows a Session's screen and types into it", async () => {
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const socket = connect(sessionId, { "tailscale-user-login": LOGIN, origin: h.base });
  let screen = "";
  socket.on("message", (data) => {
    screen += data.toString();
  });
  await new Promise((resolve) => socket.once("open", resolve));
  await eventually(() => expect(screen).toContain("fake claude ready"));
  socket.send(JSON.stringify({ type: "input", data: "\x15hello from the browser\r" }));
  await eventually(() => expect(screen).toContain("got: hello from the browser"));
  socket.close();
  // Closing the terminal leaves the Session running.
  await eventually(async () =>
    expect((await h.state()).sessions[0]?.state).toBe("running"),
  );
});

test("input sent the moment the socket opens isn't lost (#51)", async () => {
  // A reconnecting terminal sends what was typed while it was down as soon as it opens,
  // while the server is still finding the Session.
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const socket = connect(sessionId, { "tailscale-user-login": LOGIN, origin: h.base });
  let screen = "";
  socket.on("message", (data) => {
    screen += data.toString();
  });
  socket.once("open", () =>
    socket.send(JSON.stringify({ type: "input", data: "\x15typed while down\r" })),
  );
  await eventually(() => expect(screen).toContain("got: typed while down"));
  socket.close();
});

/** A socket of one terminal on a page, `client`, as the page opens each of its sockets. */
function connectAs(sessionId: string, client: string) {
  const url = `${h.base.replace("http", "ws")}/api/terminal/${sessionId}?cols=100&rows=30&client=${client}`;
  const socket = new WebSocket(url, {
    headers: { "tailscale-user-login": LOGIN, origin: h.base },
  });
  let screen = "";
  const answers: Record<string, unknown>[] = [];
  socket.on("message", (data, binary) => {
    if (binary) answers.push(JSON.parse(data.toString()));
    else screen += data.toString();
  });
  return { socket, screen: () => screen, answers };
}

test("a ping is answered at once with a binary pong, before tmux has attached (ticket 392)", async () => {
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const terminal = connectAs(sessionId, "page-one-terminal");
  terminal.socket.once("open", () =>
    terminal.socket.send(JSON.stringify({ type: "ping" })),
  );
  await eventually(() => expect(terminal.answers).toContainEqual({ type: "pong" }));
  terminal.socket.close();
});

test("the Owner's numbered keys are acknowledged once written, and sent again on another socket of the same terminal they go once (ticket 392)", async () => {
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const keys = [
    { type: "input", data: "\x15ab", seq: 1 },
    { type: "input", data: "c\r", seq: 2 },
  ];
  const first = connectAs(sessionId, "page-two-terminal");
  first.socket.once("open", () => {
    for (const key of keys) first.socket.send(JSON.stringify(key));
  });
  await eventually(() => expect(first.answers).toContainEqual({ type: "ack", seq: 2 }));
  await eventually(() => expect(first.screen()).toContain("got: abc"));
  first.socket.close();

  // Its acknowledgement was lost, say: the page sends both again on its next socket.
  const second = connectAs(sessionId, "page-two-terminal");
  second.socket.once("open", () => {
    for (const key of [...keys, { type: "input", data: "\x15d\r", seq: 3 }])
      second.socket.send(JSON.stringify(key));
  });
  await eventually(() => expect(second.answers).toContainEqual({ type: "ack", seq: 3 }));
  await eventually(() => expect(second.screen()).toContain("got: d"));
  const pane = await h.screen(sessionId);
  expect(pane.split("got: abc").length - 1).toBe(1);

  // Another terminal's keys are its own: the same numbers from it are typed.
  const other = connectAs(sessionId, "page-three-terminal");
  other.socket.once("open", () =>
    other.socket.send(JSON.stringify({ type: "input", data: "\x15e\r", seq: 1 })),
  );
  await eventually(() => expect(other.screen()).toContain("got: e"));
  second.socket.close();
  other.socket.close();
});

test("keys a socket took are typed even when it closes straight after (ticket 392)", async () => {
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const terminal = connectAs(sessionId, "page-four-terminal");
  await new Promise((resolve) => terminal.socket.once("message", resolve));
  terminal.socket.send(JSON.stringify({ type: "input", data: "\x15gone\r", seq: 1 }));
  terminal.socket.close();
  await eventually(async () => expect(await h.screen(sessionId)).toContain("got: gone"));
});

test("a socket that closes while the server finds its Session leaves no tmux client behind", async () => {
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const socket = connect(sessionId, { "tailscale-user-login": LOGIN, origin: h.base });
  socket.once("open", () => socket.terminate());
  await new Promise((resolve) => socket.once("close", resolve));
  await pause(500);
  expect(await h.clients()).toBe(0);
});

/** Opens a terminal on the Session at `size` and resolves once tmux has drawn it. */
async function attached(sessionId: string, size: { cols: number; rows: number }) {
  const socket = connect(
    sessionId,
    { "tailscale-user-login": LOGIN, origin: h.base },
    size,
  );
  // The screen from the first message on: when tmux sends its attach redraw with its first
  // bytes, a listener added after this returns would miss what's on the screen (issue 646).
  let screen = "";
  socket.on("message", (data) => {
    screen += data.toString();
  });
  await new Promise((resolve) => socket.once("message", resolve));
  const send = (message: object) => socket.send(JSON.stringify(message));
  return { socket, send, screen: () => screen };
}

test("only the terminal that claims a Session sizes it; another one's size is ignored (#52)", async () => {
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const phone = await attached(sessionId, { cols: 100, rows: 30 });
  phone.send({ type: "claim" });
  await eventually(async () =>
    expect(await h.paneSize(sessionId)).toEqual({ cols: 100, rows: 30 }),
  );

  // A hidden laptop tab attaches and resizes without claiming: the phone keeps its size.
  const laptop = await attached(sessionId, { cols: 60, rows: 20 });
  laptop.send({ type: "resize", cols: 50, rows: 15 });
  await pause(500);
  expect(await h.paneSize(sessionId)).toEqual({ cols: 100, rows: 30 });

  // The holder's own resizes still apply.
  phone.send({ type: "resize", cols: 90, rows: 28 });
  await eventually(async () =>
    expect(await h.paneSize(sessionId)).toEqual({ cols: 90, rows: 28 }),
  );

  // The laptop tab becomes visible and claims, at its own size.
  laptop.send({ type: "claim" });
  await eventually(async () =>
    expect(await h.paneSize(sessionId)).toEqual({ cols: 50, rows: 15 }),
  );

  // Typing on the phone claims it back; a terminal leaving doesn't resize.
  phone.send({ type: "input", data: "x" });
  await eventually(async () =>
    expect(await h.paneSize(sessionId)).toEqual({ cols: 90, rows: 28 }),
  );
  phone.socket.close();
  await pause(500);
  expect(await h.paneSize(sessionId)).toEqual({ cols: 90, rows: 28 });
  laptop.socket.close();
});

test("a page that's hidden lets go: its resizes no longer size the Session (#52)", async () => {
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const laptop = await attached(sessionId, { cols: 100, rows: 30 });
  laptop.send({ type: "claim" });
  await eventually(async () =>
    expect(await h.paneSize(sessionId)).toEqual({ cols: 100, rows: 30 }),
  );
  laptop.send({ type: "release" });
  laptop.send({ type: "resize", cols: 50, rows: 15 });
  await pause(500);
  expect(await h.paneSize(sessionId)).toEqual({ cols: 100, rows: 30 });
  laptop.socket.close();
});

test("keys that turn the Session to another terminal reach Claude Code at that terminal's size (#52)", async () => {
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const phone = await attached(sessionId, { cols: 100, rows: 30 });
  phone.send({ type: "claim" });
  await eventually(async () =>
    expect(await h.paneSize(sessionId)).toEqual({ cols: 100, rows: 30 }),
  );
  const laptop = await attached(sessionId, { cols: 60, rows: 20 });
  // tmux holds back a pane's resize that follows another closely; a person doesn't switch
  // Devices that fast.
  await pause(1000);
  let screen = "";
  laptop.socket.on("message", (data) => {
    screen += data.toString();
  });
  laptop.send({ type: "input", data: "\x15/size\r" });
  await eventually(() => expect(screen).toMatch(/size: \d+x\d+/));
  expect(screen).toContain("size: 60x20");
  phone.socket.close();
  laptop.socket.close();
});

test("the stand-in Claude Code's /size is its terminal's size as the line is read, not the last size it heard of (ticket 318)", async () => {
  // A loaded machine can hand Claude Code the keys before the resize signal. Stopped, the
  // stand-in gets both at once, keys first: its /size must still be the terminal's own.
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const laptop = await attached(sessionId, { cols: 60, rows: 20 });
  await eventually(() => expect(laptop.screen()).toContain("fake claude ready"));
  // Never 0: a signal to process 0 would stop this test's own process group.
  const [launch] = h.launches();
  if (!launch) throw new Error("the stand-in hasn't launched");
  const { pid } = launch;
  process.kill(pid, "SIGSTOP");
  try {
    laptop.send({ type: "claim" });
    await eventually(async () =>
      expect(await h.paneSize(sessionId)).toEqual({ cols: 60, rows: 20 }),
    );
    laptop.send({ type: "input", data: "\x15/size\r" });
    // Long enough for tmux to pass on the resize and the keys; the stand-in can't run.
    await pause(500);
  } finally {
    process.kill(pid, "SIGCONT");
  }
  await eventually(() => expect(laptop.screen()).toMatch(/size: \d+x\d+/));
  expect(laptop.screen()).toContain("size: 60x20");
  laptop.socket.close();
});

test("what a terminal sends by itself doesn't claim the Session (#52)", async () => {
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const phone = await attached(sessionId, { cols: 100, rows: 30 });
  phone.send({ type: "claim" });
  await eventually(async () =>
    expect(await h.paneSize(sessionId)).toEqual({ cols: 100, rows: 30 }),
  );
  const laptop = await attached(sessionId, { cols: 60, rows: 20 });
  laptop.send({ type: "input", data: "\x1b[?1;2c", automatic: true });
  laptop.send({ type: "input", data: "\x1b[<65;10;5M" });
  await pause(500);
  expect(await h.paneSize(sessionId)).toEqual({ cols: 100, rows: 30 });
  phone.socket.close();
  laptop.socket.close();
});

/** The HTTP status an upgrade was refused with, or undefined if it opened. */
function refusal(socket: WebSocket): Promise<number | undefined> {
  return new Promise((resolve) => {
    socket.once("unexpected-response", (_, response) => resolve(response.statusCode));
    socket.once("open", () => {
      socket.close();
      resolve(undefined);
    });
  });
}

test("a terminal upgrade without the owner's login is refused", async () => {
  const sessionId = await openSession();
  expect(await refusal(connect(sessionId, { origin: h.base }))).toBe(403);
});

test("a terminal upgrade from another site, or with no Origin, is refused", async () => {
  const sessionId = await openSession();
  const login = { "tailscale-user-login": LOGIN };
  expect(
    await refusal(connect(sessionId, { ...login, origin: "https://evil.example" })),
  ).toBe(403);
  expect(await refusal(connect(sessionId, login))).toBe(403);
});

test("a terminal upgrade that names no terminal on a page is turned away (ticket 744)", async () => {
  const sessionId = await openSession();
  const socket = new WebSocket(
    `${h.base.replace("http", "ws")}/api/terminal/${sessionId}?cols=100&rows=30`,
    { headers: { "tailscale-user-login": LOGIN, origin: h.base } },
  );
  const outcome = await new Promise((resolve) => {
    socket.once("open", () => {
      socket.close();
      resolve("opened");
    });
    socket.once("error", () => resolve("turned away"));
  });
  expect(outcome).toBe("turned away");
});

test("an exited Session whose tmux session goes as its terminal opens says it ended, and the server stays up (issue 570)", async () => {
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  process.kill(h.launches()[0]?.pid as number, "SIGKILL");
  await eventually(async () =>
    expect((await h.state()).sessions[0]?.ending?.kind).toBe("exited"),
  );
  // Gone between the server reading the Session's state and capturing its pane.
  vi.spyOn(TmuxDriver.prototype, "capture").mockRejectedValueOnce(
    new Error("can't find session"),
  );
  const socket = connect(sessionId, { "tailscale-user-login": LOGIN, origin: h.base });
  const code = await new Promise<number>((resolve) => socket.once("close", resolve));
  expect(code).toBe(TERMINAL_SESSION_ENDED);
  expect((await h.api("GET", "/api/state")).status).toBe(200);
});
