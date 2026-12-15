/**
 * The Preview (ticket 654, ADR 0064): the app a Session runs on the Host's loopback, such as a
 * project's dev server, opened from the phone. A Transcript's loopback link goes to
 * `/preview/<port>/<path>` on k-factory, which notes the port and sends the browser to the same
 * path on the Preview's own origin. That origin is a second loopback listener, published on the
 * tailnet beside k-factory's, which forwards every request and WebSocket upgrade to the noted
 * port. A dev server serves from its root, so it gets an origin of its own rather than a path
 * under k-factory's.
 */
import {
  createServer,
  request as forward,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type Server,
} from "node:http";
import { connect } from "node:net";
import type { Duplex } from "node:stream";
import { type AccessGuard, FORBIDDEN_BODY, LOGIN_HEADER } from "./access-guard.ts";

const NOTHING_OPEN =
  "Nothing is open in the Preview yet. Open a running app's address from a Session's Reading view.\n";

const nothingAnswers = (port: number) =>
  `Nothing answers on port ${port} on the Host. Start the app's dev server, then reload.\n`;

/** `/preview/<port>` and what follows it: the port, and the path and query to open there. */
const PREVIEW_PATH = /^\/preview\/(\d+)(\/[^?]*)?$/;

/** Which port the Preview shows: the last one the Owner opened, kept until a restart. */
export class Preview {
  private port: number | undefined;

  /**
   * k-factory's answer to `/preview/<port>/<path>`: notes the port and sends the browser to the
   * path on the Preview's origin, the tailnet name `request` came to at `httpsPort`. Anything
   * else under `/preview/` is a 404; any other path is not the Preview's (undefined).
   */
  open(request: Request, httpsPort: number): Response | undefined {
    const url = new URL(request.url);
    if (url.pathname !== "/preview" && !url.pathname.startsWith("/preview/"))
      return undefined;
    const match = PREVIEW_PATH.exec(url.pathname);
    const port = Number(match?.[1]);
    if (!match || !Number.isInteger(port) || port < 1 || port > 65535) {
      return new Response("Not found\n", { status: 404 });
    }
    this.port = port;
    const host = new URL(`http://${request.headers.get("host") ?? url.host}`).hostname;
    return new Response(null, {
      status: 302,
      headers: {
        location: `https://${host}:${httpsPort}${match[2] ?? "/"}${url.search}`,
      },
    });
  }

  /** The port being shown, if any. */
  get target(): number | undefined {
    return this.port;
  }
}

/**
 * The headers to send on to the app: without the Owner's login, so the app never acts as the
 * Owner, and addressed to `localhost:<port>`, the address its dev server expects (Vite, for
 * one, refuses a Host it doesn't know).
 */
function forwardedHeaders(
  headers: IncomingHttpHeaders,
  port: number,
): IncomingHttpHeaders {
  const out: IncomingHttpHeaders = { ...headers, host: `localhost:${port}` };
  delete out[LOGIN_HEADER];
  if (out.origin !== undefined) out.origin = `http://localhost:${port}`;
  return out;
}

/** A redirect the app makes to its own loopback address becomes a path on the Preview. */
function previewLocation(location: string, port: number): string {
  for (const host of ["localhost", "127.0.0.1"]) {
    const own = `http://${host}:${port}`;
    if (location === own || location.startsWith(`${own}/`)) {
      return location.slice(own.length) || "/";
    }
  }
  return location;
}

/** The Preview's own listener on the Host's loopback, behind the same guard as k-factory. */
export async function startPreviewServer(
  port: number,
  guard: AccessGuard,
  preview: Preview,
): Promise<Server> {
  const server = createServer((request: IncomingMessage, response) => {
    if (!guard.lets(request.method ?? "GET", request.headers)) {
      response.writeHead(403, { "content-type": "text/plain" }).end(FORBIDDEN_BODY);
      return;
    }
    const target = preview.target;
    if (target === undefined) {
      response.writeHead(404, { "content-type": "text/plain" }).end(NOTHING_OPEN);
      return;
    }
    const upstream = forward(
      {
        host: "127.0.0.1",
        port: target,
        method: request.method,
        path: request.url,
        headers: forwardedHeaders(request.headers, target),
      },
      (answer) => {
        const headers = { ...answer.headers };
        if (typeof headers.location === "string") {
          headers.location = previewLocation(headers.location, target);
        }
        response.writeHead(answer.statusCode ?? 502, headers);
        answer.pipe(response);
      },
    );
    upstream.on("error", () => {
      if (response.headersSent) {
        response.destroy();
        return;
      }
      response
        .writeHead(502, { "content-type": "text/plain" })
        .end(nothingAnswers(target));
    });
    request.pipe(upstream);
  });
  server.on(
    "upgrade",
    guard.wrapUpgrade((request: IncomingMessage, socket: Duplex, head: Buffer) => {
      const target = preview.target;
      if (target === undefined) {
        socket.destroy();
        return;
      }
      const upstream = connect(target, "127.0.0.1", () => {
        const headers = forwardedHeaders(request.headers, target);
        const lines = Object.entries(headers).flatMap(([name, value]) =>
          (Array.isArray(value) ? value : [value]).map((one) => `${name}: ${one}`),
        );
        upstream.write(
          `${request.method} ${request.url} HTTP/1.1\r\n${lines.join("\r\n")}\r\n\r\n`,
        );
        upstream.write(head);
        socket.pipe(upstream).pipe(socket);
      });
      upstream.on("error", () => socket.destroy());
      socket.on("error", () => upstream.destroy());
    }),
  );
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
    server.listen(port, "127.0.0.1");
  });
  return server;
}
