/**
 * The Preview (ticket 654, ADR 0064): the Host's own dev server, opened from the phone on its
 * own origin, behind the one login. Driven as `tailscale serve` would: plain HTTP to the
 * loopback listeners, with the login header it adds.
 */
import { createServer, get, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, expect, test } from "vitest";
import { WebSocket, WebSocketServer } from "ws";
import { type Harness, LOGIN, startHarness } from "./harness.ts";

let h: Harness;
let app: Server;
let appPort: number;
let seen: IncomingMessage[];

beforeEach(async () => {
  h = await startHarness();
  seen = [];
  // A stand-in for a project's dev server: it echoes what it was asked, and live-reloads.
  app = createServer((request, response) => {
    seen.push(request);
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      response.setHeader("content-type", "text/plain");
      response.end(`${request.method} ${request.url} ${body}`);
    });
  });
  const live = new WebSocketServer({ server: app });
  live.on("connection", (socket) => socket.send("reload"));
  await new Promise<void>((resolve) => app.listen(0, "127.0.0.1", resolve));
  appPort = (app.address() as AddressInfo).port;
});

afterEach(async () => {
  await new Promise<void>((resolve) => app.close(() => resolve()));
  app.closeAllConnections();
  await h.close();
});

const preview = () => `http://127.0.0.1:${h.server.previewPort}`;
const owner = { "tailscale-user-login": LOGIN };

/**
 * Opens `port`'s app at `path` as a link would, addressed as `tailscale serve` addresses it, and
 * returns k-factory's answer: its status and where it sent the browser. Through `node:http`,
 * since `fetch` won't send a Host of its own.
 */
function open(port: number, path = "/"): Promise<{ status: number; location?: string }> {
  return new Promise((resolve, reject) => {
    get(
      `${h.base}/preview/${port}${path}`,
      { headers: { ...owner, host: "host.tailnet.example:8443" } },
      (response) => {
        response.resume();
        resolve({
          status: response.statusCode ?? 0,
          location: response.headers.location,
        });
      },
    ).on("error", reject);
  });
}

test("a link to the Host's loopback sends the browser to the same path on the Preview's origin", async () => {
  const response = await open(appPort, "/src/main.ts?t=1");

  expect(response.status).toBe(302);
  expect(response.location).toBe("https://host.tailnet.example:10000/src/main.ts?t=1");
});

test("the Preview serves the chosen app from its root, with its path, query and body", async () => {
  await open(appPort);

  const read = await fetch(`${preview()}/@vite/client?x=1`, { headers: owner });
  expect(read.status).toBe(200);
  expect(await read.text()).toBe("GET /@vite/client?x=1 ");

  const write = await fetch(`${preview()}/api/save`, {
    method: "POST",
    headers: { ...owner, origin: preview(), host: new URL(preview()).host },
    body: "hello",
  });
  expect(await write.text()).toBe("POST /api/save hello");
});

test("the app never sees the Owner's login, so it can't act as the Owner", async () => {
  await open(appPort);
  await fetch(`${preview()}/`, { headers: owner });

  expect(seen.at(-1)?.headers["tailscale-user-login"]).toBeUndefined();
});

test("the Preview lets in only the one login, and a write only from its own origin", async () => {
  await open(appPort);

  expect((await fetch(`${preview()}/`)).status).toBe(403);
  expect(
    (
      await fetch(`${preview()}/`, {
        headers: { "tailscale-user-login": "someone@else" },
      })
    ).status,
  ).toBe(403);
  expect(
    (
      await fetch(`${preview()}/api/save`, {
        method: "POST",
        headers: { ...owner, origin: "https://elsewhere.example" },
        body: "x",
      })
    ).status,
  ).toBe(403);
  expect(seen).toHaveLength(0);
});

test("the app's live reload reaches the phone through the Preview", async () => {
  await open(appPort);

  const socket = new WebSocket(`ws://127.0.0.1:${h.server.previewPort}/`, {
    headers: { ...owner, origin: preview() },
  });
  const first = await new Promise<string>((resolve, reject) => {
    socket.once("message", (data) => resolve(String(data)));
    socket.once("error", reject);
  });
  socket.close();
  expect(first).toBe("reload");
});

test("with nothing opened yet, the Preview says how to open a running app", async () => {
  const response = await fetch(`${preview()}/`, { headers: owner });

  expect(response.status).toBe(404);
  expect(await response.text()).toContain("Reading view");
});

test("when nothing answers on the port, the Preview says so in one line", async () => {
  const gone = appPort;
  await new Promise<void>((resolve) => app.close(() => resolve()));
  app.closeAllConnections();
  await open(gone);

  const response = await fetch(`${preview()}/`, { headers: owner });

  expect(response.status).toBe(502);
  expect(await response.text()).toBe(
    `Nothing answers on port ${gone} on the Host. Start the app's dev server, then reload.\n`,
  );
});

test("a link to a port that isn't one is refused", async () => {
  expect((await open(0)).status).toBe(404);
  expect((await open(70000)).status).toBe(404);
});
