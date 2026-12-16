import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { afterEach, beforeEach, expect, test } from "vitest";
import { WebSocket } from "ws";
import { WORKING_OPTION } from "../src/server/tmux.ts";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, LOGIN, pause, startHarness } from "./harness.ts";

/** #354: a running Session says whether Claude Code is Working or it is the Owner's turn. */
let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

/** Opens a Grill Session and waits until its Prompt is typed in, unsent. */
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

const turn = async () => (await h.state()).sessions[0]?.turn;

/** A terminal open on the Session, as a Device viewing it, once it shows the screen. */
async function view(sessionId: string): Promise<WebSocket> {
  const socket = new WebSocket(
    `${h.base.replace("http", "ws")}/api/terminal/${sessionId}?cols=100&rows=30&client=${randomUUID()}`,
    { headers: { "tailscale-user-login": LOGIN, origin: h.base } },
  );
  await new Promise((resolve) => socket.once("message", resolve));
  return socket;
}

test("a Session opened with its Prompt unsent is the Owner's turn", async () => {
  await openSession();
  await eventually(async () => expect(await turn()).toBe("yours"));
});

test("a message sent makes it Working until Claude Code answers", async () => {
  const id = await openSession();
  await h.send(id, "/work");
  await eventually(async () => expect(await turn()).toBe("working"));
  await pause(300);
  expect(await turn()).toBe("working");
  await h.send(id, "and then");
  await eventually(async () => expect(await h.screen(id)).toContain("got: and then"));
  await eventually(async () => expect(await turn()).toBe("yours"));
});

test("a turn that ends on a question in plain text hands the turn back", async () => {
  const id = await openSession();
  await h.send(id, "/grill-questions");
  await eventually(async () => expect(await h.screen(id)).toContain("got: /grill"));
  await eventually(async () => expect(await turn()).toBe("yours"));
});

test("a turn that stops on the rate limit hands the turn back", async () => {
  const id = await openSession();
  await h.send(id, "/rate-limit");
  await eventually(async () => expect(await h.screen(id)).toContain("rate limit"));
  await eventually(async () => expect(await turn()).toBe("yours"));
});

test("Waiting partway through a turn keeps it on that turn", async () => {
  const id = await openSession();
  await h.send(id, "/ask");
  await eventually(async () =>
    expect((await h.state()).sessions[0]?.attention).toBe("waiting"),
  );
  expect(await turn()).toBe("working");
});

for (const [name, key] of [
  ["Escape", "\x1b"],
  ["Ctrl+C", "\x03"],
] as const) {
  test(`the Owner's ${name} ends the turn, though an interrupt fires no hook`, async () => {
    const id = await openSession();
    await h.send(id, "/work");
    await eventually(async () => expect(await turn()).toBe("working"));
    const socket = await view(id);
    socket.send(JSON.stringify({ type: "input", data: key }));
    await eventually(async () => expect(await h.screen(id)).toContain("Interrupted"));
    await eventually(async () => expect(await turn()).toBe("yours"));
    socket.close();
  });
}

test("a key that only starts with Escape, and what the terminal answers by itself, don't end the turn", async () => {
  const id = await openSession();
  await h.send(id, "/work");
  await eventually(async () => expect(await turn()).toBe("working"));
  const socket = await view(id);
  socket.send(JSON.stringify({ type: "input", data: "\x1b[A" }));
  socket.send(JSON.stringify({ type: "input", data: "\x1b", automatic: true }));
  await pause(500);
  expect(await turn()).toBe("working");
  socket.close();
});

test("a running Session whose hooks haven't marked its turn yet reads as Working", async () => {
  const id = await openSession();
  await eventually(async () => expect(await turn()).toBe("yours"));
  await promisify(execFile)("tmux", [
    "-L",
    h.tmux.socket,
    "set-option",
    "-p",
    "-u",
    "-t",
    h.tmux.paneTarget(id),
    WORKING_OPTION,
  ]);
  await eventually(async () => expect(await turn()).toBe("working"));
});

test("an exited Session is on no turn", async () => {
  const id = await openSession();
  await h.send(id, "/exit");
  await eventually(async () =>
    expect((await h.state()).sessions[0]?.state).toBe("exited"),
  );
  expect(await turn()).toBeNull();
});
