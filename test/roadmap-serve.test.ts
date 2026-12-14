/**
 * Ticket 577: the roadmap dashboard's server. It serves the page, the three data files and the
 * page's font on the loopback address, and nothing else: `tailscale serve` publishes it on the
 * tailnet, never the public internet (principle 2).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  listenLoopback,
  publishArgs,
  publishPlan,
  ROADMAP_HTTPS_PORT,
  ROADMAP_PORT,
  roadmapServer,
} from "../scripts/roadmap/serve.ts";
import { DEFAULT_HTTPS_PORT, parseServeConfig } from "../scripts/tailscale-serve.ts";

let dir: string;
let server: Server;
let base: string;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "kf-roadmap-serve-"));
  writeFileSync(join(dir, "roadmap.json"), '{"contentHash":"abc"}');
  writeFileSync(join(dir, "checked.json"), '{"checkedAt":"2026-12-14T05:00:00Z"}');
  writeFileSync(join(dir, "builders.json"), '{"builders":[]}');
  mkdirSync(join(dir, "state", "main", ".auto"), { recursive: true });
  writeFileSync(join(dir, "state", "main", ".auto", "scan.json"), "{}");
  server = roadmapServer(dir);
  const address = await listenLoopback(server, 0);
  base = `http://127.0.0.1:${address.port}`;
});
afterEach(async () => {
  await new Promise((done) => server.close(done));
  rmSync(dir, { recursive: true, force: true });
});

describe("the dashboard's server", () => {
  test("listens on the loopback address only", () => {
    expect((server.address() as AddressInfo).address).toBe("127.0.0.1");
  });

  test("serves the page at the root, with nothing on it loaded from elsewhere", async () => {
    const res = await fetch(`${base}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/^text\/html/);
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    const html = await res.text();
    expect(html).toContain("<title>k-factory roadmap</title>");
    expect(html).not.toMatch(/src="https?:|href="https?:\/\/(?!github\.com)/);
  });

  test("serves the three data files fresh each time", async () => {
    for (const name of ["roadmap.json", "checked.json", "builders.json"]) {
      const res = await fetch(`${base}/data/${name}`);
      expect(res.status, name).toBe(200);
      expect(res.headers.get("content-type")).toMatch(/^application\/json/);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    expect(await (await fetch(`${base}/data/roadmap.json`)).json()).toEqual({
      contentHash: "abc",
    });
  });

  test("serves the page's script and styles from its own address", async () => {
    const js = await fetch(`${base}/dashboard.js`);
    expect(js.status).toBe(200);
    expect(js.headers.get("content-type")).toMatch(/^text\/javascript/);
    const css = await fetch(`${base}/dashboard.css`);
    expect(css.headers.get("content-type")).toMatch(/^text\/css/);
    const policy = js.headers.get("content-security-policy") ?? "";
    expect(policy).toContain("script-src 'self';");
  });

  test("serves the page's font", async () => {
    const res = await fetch(`${base}/fonts/geist.woff2`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("font/woff2");
  });

  test("a data file not written yet is not found", async () => {
    rmSync(join(dir, "builders.json"));
    expect((await fetch(`${base}/data/builders.json`)).status).toBe(404);
  });

  test("nothing else is served: other data, the repo's files, or a way out of the folder", async () => {
    for (const path of [
      "/data/state/main/.auto/scan.json",
      "/data/.cache/edges.json",
      "/data/%2e%2e/package.json",
      "/data/../package.json",
      "/package.json",
      "/scripts/roadmap/serve.ts",
      "/index.html/",
      "/fonts/geist-latin-wght-normal.woff2",
      "/page/index.html",
      "/constructor",
      "/__proto__",
    ]) {
      expect((await fetch(`${base}${path}`)).status, path).toBe(404);
    }
  });

  test("only reads: any other method is refused", async () => {
    const res = await fetch(`${base}/data/roadmap.json`, { method: "POST", body: "{}" });
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("GET, HEAD");
  });
});

describe("publishing on the tailnet", () => {
  test("tailscale serve publishes the loopback address on its own HTTPS port", () => {
    expect(publishArgs()).toEqual([
      "serve",
      "--bg",
      `--https=${ROADMAP_HTTPS_PORT}`,
      `http://127.0.0.1:${ROADMAP_PORT}`,
    ]);
    expect(ROADMAP_HTTPS_PORT).not.toBe(DEFAULT_HTTPS_PORT);
    expect(ROADMAP_HTTPS_PORT).not.toBe(443);
  });

  test("it publishes on a free port, leaves its own entry alone, and never takes over another", () => {
    const web = (proxy: string) =>
      parseServeConfig(
        JSON.stringify({
          TCP: { [ROADMAP_HTTPS_PORT]: { HTTPS: true } },
          Web: {
            [`mac.tailnet.ts.net:${ROADMAP_HTTPS_PORT}`]: {
              Handlers: { "/": { Proxy: proxy } },
            },
          },
        }),
      );
    expect(publishPlan(parseServeConfig("{}"))).toBe("publish");
    expect(publishPlan(web(`http://127.0.0.1:${ROADMAP_PORT}`))).toBe("published");
    expect(publishPlan(web("http://127.0.0.1:3000"))).toBe("taken");
  });
});
