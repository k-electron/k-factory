import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  buildLaunchAgentPlist,
  claudeCodeOnHost,
  findPrerequisites,
  leftToDelete,
  parseTailscaleStatus,
  testEnv,
} from "../scripts/install-lib.ts";
import {
  findOwnEntries,
  parseServeConfig,
  portUse,
  serveOffArgs,
  servePublishArgs,
  serveUrl,
} from "../scripts/tailscale-serve.ts";
import { CLAUDE_CODE_VERSION } from "../src/server/claude-code.ts";

describe("install", () => {
  // Ticket 413 (spec 410, ADR 0053): setup and status name the Host's Claude Code beside the
  // pinned one, and change nothing on the Host. Issue 414 (ADR 0054): Sessions run the Owner's own
  // Claude Code, so a newer one is shown plainly, with no warning and no pointer to the docs.
  test("names the Host's Claude Code beside the pinned one, with no warning when they differ", () => {
    expect(claudeCodeOnHost(`${CLAUDE_CODE_VERSION} (Claude Code)\n`)).toBe(
      `${CLAUDE_CODE_VERSION}, the version k-factory is checked against`,
    );
    expect(claudeCodeOnHost("9.9.9 (Claude Code)\n")).toBe(
      `9.9.9, k-factory is checked against ${CLAUDE_CODE_VERSION}`,
    );
    expect(claudeCodeOnHost(null)).toBe(
      `version unknown, k-factory is checked against ${CLAUDE_CODE_VERSION}`,
    );
  });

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

  test("finds k-factory's entry beside its Preview's, and takes each down by its port (ticket 654)", () => {
    const config = parseServeConfig(
      JSON.stringify({
        Web: {
          "mini.example.ts.net:8443": {
            Handlers: { "/": { Proxy: "http://127.0.0.1:7780" } },
          },
          "mini.example.ts.net:10000": {
            Handlers: { "/": { Proxy: "http://127.0.0.1:7781" } },
          },
        },
      }),
    );
    const [own, ...more] = findOwnEntries(config, 7780);
    expect(own?.port).toBe(8443);
    expect(more).toEqual([]);
    expect(findOwnEntries(config, 7781).map((entry) => entry.port)).toEqual([10000]);
    if (own) expect(serveOffArgs(own)).toEqual(["serve", "--https=8443", "off"]);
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

describe("uninstall", () => {
  test("after a purge, the folder setup made for the clone and the data is what's left to delete (ticket 389)", () => {
    const home = "/Users/owner/Library/Application Support/k-factory";
    expect(leftToDelete(`${home}/app`, `${home}/data`)).toBe(home);
  });

  test("a clone anywhere else leaves just itself", () => {
    expect(
      leftToDelete("/Users/owner/src/k-factory", "/Users/owner/Library/k-factory/data"),
    ).toBe("/Users/owner/src/k-factory");
  });
});

describe("the Host's build", () => {
  test("runs the tests with a home inside the checkout, so what they write stays there (ticket 389)", () => {
    const env = testEnv("/Users/owner/Library/Application Support/k-factory/app", {
      HOME: "/Users/owner",
      PATH: "/usr/bin",
    });
    expect(env).toEqual({
      HOME: "/Users/owner/Library/Application Support/k-factory/app/.runtime/home",
      PATH: "/usr/bin",
    });
  });
});
