import { afterEach, beforeEach, expect, test } from "vitest";
import { WebSocket } from "ws";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, LOGIN, pause, startHarness } from "./harness.ts";

let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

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
  return moved.body.sessionId;
}

function connect(sessionId: string, headers: Record<string, string>) {
  const url = `${h.base.replace("http", "ws")}/api/terminal/${sessionId}?cols=100&rows=30`;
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

test("a socket that closes while the server finds its Session leaves no tmux client behind", async () => {
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const socket = connect(sessionId, { "tailscale-user-login": LOGIN, origin: h.base });
  socket.once("open", () => socket.terminate());
  await new Promise((resolve) => socket.once("close", resolve));
  await pause(500);
  expect(await h.clients()).toBe(0);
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
