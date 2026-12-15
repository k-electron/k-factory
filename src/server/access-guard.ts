import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";

/** The header `tailscale serve` adds to every request it proxies. */
export const LOGIN_HEADER = "tailscale-user-login";

const FORBIDDEN_BODY = "Forbidden\n";

/**
 * Whether a request's `Origin` header names the `Host` it was addressed to: the tailnet name
 * behind `tailscale serve`, or the dev server's own address behind the Vite proxy. Browsers
 * attach `Origin` to every write and every WebSocket upgrade, and `tailscale serve` adds the
 * Owner's login to anything their browser sends, so without this check any web page the Owner
 * visits could drive the app. A missing `Origin`, "null" from a sandboxed frame, and garbage
 * all fail.
 */
function originMatchesHost(
  origin: string | null | undefined,
  host: string | null | undefined,
): boolean {
  if (!origin || !host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

const READ_METHODS = new Set(["GET", "HEAD"]);

/**
 * Whether `method` only reads. A read needs no `Origin`, because a page on another site can't
 * read the answer, and it is not a change any Device needs to hear of.
 */
export function isRead(method: string): boolean {
  return READ_METHODS.has(method.toUpperCase());
}

/**
 * The access guard (ADR-0002, taken from k-bench): a request gets in only when its
 * `Tailscale-User-Login` header equals the instance's configured login exactly. A missing
 * header, any other value, and an unset (empty) configured login are all refused, so a
 * misconfigured instance fails closed. A write or a WebSocket upgrade must also carry an
 * `Origin` that matches `Host` (see `originMatchesHost`); a read checks the login only.
 */
export class AccessGuard {
  private readonly allowedLogin: string;

  constructor(allowedLogin: string) {
    this.allowedLogin = allowedLogin;
  }

  allows(login: string | null | undefined): boolean {
    return this.allowedLogin !== "" && login === this.allowedLogin;
  }

  /**
   * Whether a plain HTTP request gets in, by its method and headers: the rule `wrapFetch`
   * applies, for a server that isn't a fetch handler (the Preview's, ticket 654).
   */
  lets(
    method: string,
    headers: { [name: string]: string | string[] | undefined },
  ): boolean {
    const login = headers[LOGIN_HEADER];
    const origin = headers.origin;
    return (
      typeof login === "string" &&
      this.allows(login) &&
      (isRead(method) ||
        (typeof origin === "string" && originMatchesHost(origin, headers.host as string)))
    );
  }

  /**
   * Wraps a fetch handler so that it only ever sees allowed requests. WebSocket upgrades never
   * reach it: they go through `wrapUpgrade`, which has no exemption for reads.
   */
  wrapFetch(
    fetch: (request: Request) => Response | Promise<Response>,
  ): (request: Request) => Response | Promise<Response> {
    return (request) =>
      this.allows(request.headers.get(LOGIN_HEADER)) &&
      (isRead(request.method) ||
        originMatchesHost(request.headers.get("origin"), request.headers.get("host")))
        ? fetch(request)
        : new Response(FORBIDDEN_BODY, { status: 403 });
  }

  /** Wraps a WebSocket upgrade handler. A refused upgrade is answered with a plain 403. */
  wrapUpgrade(
    handler: (request: IncomingMessage, socket: Duplex, head: Buffer) => void,
  ): (request: IncomingMessage, socket: Duplex, head: Buffer) => void {
    return (request, socket, head) => {
      const login = request.headers[LOGIN_HEADER];
      if (
        typeof login === "string" &&
        this.allows(login) &&
        originMatchesHost(request.headers.origin, request.headers.host)
      ) {
        handler(request, socket, head);
        return;
      }
      socket.end(
        "HTTP/1.1 403 Forbidden\r\n" +
          "Content-Type: text/plain\r\n" +
          `Content-Length: ${FORBIDDEN_BODY.length}\r\n` +
          "Connection: close\r\n\r\n" +
          FORBIDDEN_BODY,
      );
    };
  }
}
