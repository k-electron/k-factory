import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { afterEach, beforeEach, expect, test } from "vitest";
import { WebSocket } from "ws";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, LOGIN, pause, startHarness } from "./harness.ts";

/** #5: a Session that needs the Owner says so: Waiting, or a Bell. */
let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

/** Opens a Grill Session and waits until its Claude Code is ready. */
async function openSession(): Promise<string> {
  const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
    .body;
  const idea = (
    await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title: "T" })
  ).body;
  const grill = (await h.state()).stages[0];
  const { sessionId } = (
    await h.api<{ sessionId: string }>("POST", `/api/ideas/${idea.id}/moves`, {
      to: grill?.id,
    })
  ).body;
  await eventually(async () => expect(await h.screen(sessionId)).toContain("/grill"));
  return sessionId;
}

const attention = async () => (await h.state()).sessions[0]?.attention;

/** A terminal open on the Session, as a Device viewing it, once it shows the screen. */
async function view(sessionId: string): Promise<WebSocket> {
  const socket = new WebSocket(
    `${h.base.replace("http", "ws")}/api/terminal/${sessionId}?cols=100&rows=30&client=${randomUUID()}`,
    { headers: { "tailscale-user-login": LOGIN, origin: h.base } },
  );
  await new Promise((resolve) => socket.once("message", resolve));
  return socket;
}

test("a Session starts needing nothing", async () => {
  await openSession();
  expect(await attention()).toBeNull();
});

test("a permission prompt is Waiting until Claude Code carries on", async () => {
  const id = await openSession();
  await h.send(id, "/ask");
  await eventually(async () => expect(await attention()).toBe("waiting"));
  await h.send(id, "go on");
  await eventually(async () => expect(await attention()).toBeNull());
});

test("a question and a plan to approve are Waiting too", async () => {
  const id = await openSession();
  await h.send(id, "/question");
  await eventually(async () => expect(await attention()).toBe("waiting"));
  await h.send(id, "fine");
  await eventually(async () => expect(await attention()).toBeNull());
  await h.send(id, "/plan");
  await eventually(async () => expect(await attention()).toBe("waiting"));
});

test("a subagent's prompt is Waiting, and another subagent's tool doesn't end it", async () => {
  const id = await openSession();
  await h.send(id, "/agent-asks");
  await eventually(async () => expect(await attention()).toBe("waiting"));
  await pause(500);
  expect(await attention()).toBe("waiting");
});

test("compaction doesn't end Waiting", async () => {
  const id = await openSession();
  await h.send(id, "/ask-then-compact");
  await eventually(async () => expect(await attention()).toBe("waiting"));
  await pause(500);
  expect(await attention()).toBe("waiting");
});

test("viewing doesn't end Waiting, but the Owner's own key does", async () => {
  // A denied tool fires no hook, so the Owner's answer is the only sign (k-bench ba00861).
  const id = await openSession();
  await h.send(id, "/ask");
  await eventually(async () => expect(await attention()).toBe("waiting"));
  const socket = await view(id);
  await pause(500);
  expect(await attention()).toBe("waiting");
  socket.send(JSON.stringify({ type: "input", data: "n" }));
  await eventually(async () => expect(await attention()).toBeNull());
  socket.close();
});

test("scrolling, and what the terminal answers by itself, don't end Waiting", async () => {
  // xterm.js sends mouse reports for the wheel once tmux asks for the mouse, and answers
  // tmux's queries itself; neither is the Owner answering (k-bench's ownerSent).
  const id = await openSession();
  await h.send(id, "/ask");
  await eventually(async () => expect(await attention()).toBe("waiting"));
  const socket = await view(id);
  socket.send(JSON.stringify({ type: "input", data: "\x1b[<64;10;5M\x1b[<65;10;5M" }));
  socket.send(JSON.stringify({ type: "input", data: "\x1b[?1;2c", automatic: true }));
  await pause(500);
  expect(await attention()).toBe("waiting");
  socket.close();
});

test("the Owner's key ends Waiting with another pane split off and focused", async () => {
  const id = await openSession();
  await h.send(id, "/ask");
  await eventually(async () => expect(await attention()).toBe("waiting"));
  await promisify(execFile)("tmux", [
    "-L",
    h.tmux.socket,
    "split-window",
    "-t",
    h.tmux.paneTarget(id),
  ]);
  const socket = await view(id);
  socket.send(JSON.stringify({ type: "input", data: "n" }));
  await eventually(async () => expect(await attention()).toBeNull());
  socket.close();
});

test("a Bell rung while nobody views the Session holds until a Device views it", async () => {
  const id = await openSession();
  await h.send(id, "/bell");
  await eventually(async () => expect(await attention()).toBe("bell"));
  const socket = await view(id);
  await eventually(async () => expect(await attention()).toBeNull());
  socket.close();
});

test("a Bell rung while a Device views the Session isn't kept", async () => {
  const id = await openSession();
  const socket = await view(id);
  socket.send(JSON.stringify({ type: "input", data: "\x15/bell\r" }));
  await eventually(async () => expect(await h.screen(id)).toContain("got: /bell"));
  await pause(500);
  expect(await attention()).toBeNull();
  socket.close();
});

test("Waiting outranks a Bell", async () => {
  const id = await openSession();
  await h.send(id, "/bell");
  await eventually(async () => expect(await attention()).toBe("bell"));
  await h.send(id, "/ask");
  await eventually(async () => expect(await attention()).toBe("waiting"));
});
