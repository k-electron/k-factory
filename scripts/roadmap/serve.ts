/**
 * The roadmap dashboard's server (ticket 577), a development script, not part of the shipped
 * app. It serves the page, the three files `pnpm roadmap` writes and the page's font, on the
 * loopback address and nothing else; `tailscale serve` publishes it on the tailnet on its own
 * HTTPS port, never the public internet (principle 2).
 */
import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { portUse, type ServeConfig, servePublishArgs } from "../tailscale-serve.ts";
import { REPO_ROOT } from "./files.ts";

/** Where the dashboard listens on the Mac: not the Installed app's 7780 or the dev server's 7790. */
export const ROADMAP_PORT = 7785;
/** Its tailnet port: not k-factory's 8443 or k-bench's 443. */
export const ROADMAP_HTTPS_PORT = 8444;

const PAGE_DIR = join(REPO_ROOT, "scripts", "roadmap", "page");
/** The page's own files, by the path each is served at. */
const PAGE: Record<string, { file: string; type: string }> = {
  "/": { file: join(PAGE_DIR, "index.html"), type: "text/html; charset=utf-8" },
  "/index.html": { file: join(PAGE_DIR, "index.html"), type: "text/html; charset=utf-8" },
  "/dashboard.css": {
    file: join(PAGE_DIR, "dashboard.css"),
    type: "text/css; charset=utf-8",
  },
  "/dashboard.js": {
    file: join(PAGE_DIR, "dashboard.js"),
    type: "text/javascript; charset=utf-8",
  },
};
const FONT = join(
  REPO_ROOT,
  "node_modules",
  "@fontsource-variable",
  "geist",
  "files",
  "geist-latin-wght-normal.woff2",
);
const DATA = new Set(["roadmap.json", "checked.json", "builders.json"]);

/** Everything the page loads is its own server's; style attributes are the one thing inline. */
const HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

/** What a path serves: a file and its type, or nothing. */
function route(path: string, dir: string): { file: string; type: string } | null {
  const page = Object.hasOwn(PAGE, path) ? PAGE[path] : undefined;
  if (page) return page;
  if (path === "/fonts/geist.woff2") return { file: FONT, type: "font/woff2" };
  const name = path.startsWith("/data/") ? path.slice("/data/".length) : null;
  if (name !== null && DATA.has(name)) {
    return { file: join(dir, name), type: "application/json; charset=utf-8" };
  }
  return null;
}

/** The dashboard's server over the data folder `dir`, not listening yet. */
export function roadmapServer(dir: string): Server {
  return createServer(async (req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { ...HEADERS, Allow: "GET, HEAD" }).end();
      return;
    }
    // The raw path, undecoded: `%2e%2e` or `..` match no route, so nothing outside is reachable.
    const target = route((req.url ?? "/").split("?")[0] ?? "/", dir);
    const body = target ? await readFile(target.file).catch(() => null) : null;
    if (!target || !body) {
      res.writeHead(404, { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" });
      res.end(req.method === "HEAD" ? undefined : "Not found\n");
      return;
    }
    res.writeHead(200, {
      ...HEADERS,
      "Content-Type": target.type,
      "Content-Length": body.length,
    });
    res.end(req.method === "HEAD" ? undefined : body);
  });
}

/** Listens on 127.0.0.1 only, whatever else the machine has; `port` 0 picks a free one. */
export function listenLoopback(server: Server, port: number): Promise<AddressInfo> {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server.address() as AddressInfo));
  });
}

/** The `tailscale` arguments that publish the dashboard on the tailnet. */
export function publishArgs(): string[] {
  return servePublishArgs(ROADMAP_HTTPS_PORT, ROADMAP_PORT);
}

/**
 * What publishing does given what Tailscale serves now: publish on a free port, nothing when the
 * dashboard is already there, and stop when something else has the port.
 */
export function publishPlan(config: ServeConfig): "publish" | "published" | "taken" {
  const use = portUse(config, ROADMAP_HTTPS_PORT, ROADMAP_PORT);
  return use.kind === "free" ? "publish" : use.kind === "own" ? "published" : "taken";
}
