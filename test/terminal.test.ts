import { afterEach, beforeEach, expect, test } from "vitest";
import { WebSocket } from "ws";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, LOGIN, startHarness } from "./harness.ts";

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
  await h.api("PATCH", `/api/ideas/${idea.id}`, { stageId: grill?.id });
  const opened = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.id}/sessions`,
    {
      prompt: "",
      mode: "fresh",
      launch: { model: "default", effort: "default", advisor: "default" },
    },
  );
  return opened.body.sessionId;
}

function connect(sessionId: string, headers: Record<string, string>) {
  const url = `${h.base.replace("http", "ws")}/api/terminal/${sessionId}?cols=100&rows=30`;
  return new WebSocket(url, { headers });
}

test("the terminal shows a Session's screen and types into it", async () => {
  const sessionId = await openSession();
  await eventually(() => expect(h.launches()).toHaveLength(1));
  const socket = connect(sessionId, { "tailscale-user-login": LOGIN });
  let screen = "";
  socket.on("message", (data) => {
    screen += data.toString();
  });
  await new Promise((resolve) => socket.once("open", resolve));
  await eventually(() => expect(screen).toContain("fake claude ready"));
  socket.send(JSON.stringify({ type: "input", data: "hello from the browser\r" }));
  await eventually(() => expect(screen).toContain("got: hello from the browser"));
  socket.close();
  // Closing the terminal leaves the Session running.
  await eventually(async () => expect((await h.state()).sessions[0]?.running).toBe(true));
});

test("a terminal upgrade without the owner's login is refused", async () => {
  const sessionId = await openSession();
  const socket = connect(sessionId, {});
  const status = await new Promise<number | undefined>((resolve) => {
    socket.once("unexpected-response", (_, response) => resolve(response.statusCode));
    socket.once("open", () => resolve(undefined));
  });
  expect(status).toBe(403);
});
