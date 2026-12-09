import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  buildLaunchAgentPlist,
  findPrerequisites,
  parseTailscaleStatus,
} from "../scripts/install-lib.ts";
import {
  parseServeConfig,
  portUse,
  servePublishArgs,
  serveUrl,
} from "../scripts/tailscale-serve.ts";

describe("install", () => {
  test("reads the tailnet login and name from tailscale status", () => {
    const json = JSON.stringify({
      Self: { UserID: 7, DNSName: "mini.example.ts.net." },
      User: { "7": { LoginName: "you@example.com" } },
    });
    expect(parseTailscaleStatus(json)).toEqual({
      login: "you@example.com",
      dnsName: "mini.example.ts.net",
    });
    expect(() => parseTailscaleStatus("{}")).toThrow(/tailnet login/);
  });

  test("the server agent stays up and the update agent runs on an interval", () => {
    const base = {
      programArguments: ["/app/.runtime/bin/node", "/app/src/server/main.ts"],
      workingDirectory: "/app",
      logPath: "/logs/server.log",
      env: { K_FACTORY_ALLOWED_LOGIN: "you@example.com" },
    };
    const server = buildLaunchAgentPlist({ label: "com.k-factory.server", ...base });
    expect(server).toContain("<key>KeepAlive</key>");
    expect(server).toContain("<key>AbandonProcessGroup</key>");
    expect(server).toContain("<string>/app/src/server/main.ts</string>");
    const update = buildLaunchAgentPlist({
      label: "com.k-factory.update",
      ...base,
      startInterval: 3600,
    });
    expect(update).toContain("<integer>3600</integer>");
    expect(update).not.toContain("KeepAlive");
  });

  test("publishes on a port of its own and leaves other entries alone", () => {
    const config = parseServeConfig(
      JSON.stringify({
        TCP: { "443": { HTTPS: true }, "8443": { HTTPS: true } },
        Web: {
          "mini.example.ts.net:443": {
            Handlers: { "/": { Proxy: "http://127.0.0.1:7680" } },
          },
          "mini.example.ts.net:8443": {
            Handlers: { "/": { Proxy: "http://127.0.0.1:7780" } },
          },
        },
      }),
    );
    expect(portUse(config, 443, 7780).kind).toBe("other");
    expect(portUse(config, 8443, 7780).kind).toBe("own");
    expect(portUse(config, 9443, 7780).kind).toBe("free");
    expect(servePublishArgs(8443, 7780)).toEqual([
      "serve",
      "--bg",
      "--https=8443",
      "http://127.0.0.1:7780",
    ]);
    expect(serveUrl("mini.example.ts.net", 8443)).toBe(
      "https://mini.example.ts.net:8443/",
    );
  });
});

describe("install prerequisites", () => {
  test("tmux, git, Claude Code and the GitHub CLI are each required", () => {
    const dir = mkdtempSync(join(tmpdir(), "kf-bin-"));
    for (const name of ["tmux", "git", "claude"]) {
      writeFileSync(join(dir, name), "#!/bin/sh\n", { mode: 0o755 });
    }
    const { found, missing } = findPrerequisites([dir]);
    expect(Object.keys(found).sort()).toEqual(["claude", "git", "tmux"]);
    expect(missing).toEqual(["gh"]);
    rmSync(dir, { recursive: true });
  });
});
