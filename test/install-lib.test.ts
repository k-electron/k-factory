import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  buildLaunchAgentPlist,
  buildSystemdTimer,
  buildSystemdUnit,
  claudeCodeOnHost,
  findPrerequisites,
  hostPaths,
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
import { installRoot } from "../src/server/config.ts";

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
      httpsCertificates: false,
    });
    expect(() => parseTailscaleStatus("{}")).toThrow(/tailnet login/);
  });

  test("HTTPS certificates are on when the tailnet will get one for this machine's name", () => {
    const status = (CertDomains: unknown) =>
      JSON.stringify({
        Self: { UserID: 7, DNSName: "mini.example.ts.net." },
        User: { "7": { LoginName: "you@example.com" } },
        CertDomains,
      });
    expect(parseTailscaleStatus(status(["mini.example.ts.net"])).httpsCertificates).toBe(
      true,
    );
    expect(parseTailscaleStatus(status(["other.example.ts.net"])).httpsCertificates).toBe(
      false,
    );
    expect(parseTailscaleStatus(status(null)).httpsCertificates).toBe(false);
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

// Issue 801 (ADR 0067): a Linux Host runs k-factory under systemd's user manager, as a Mac
// runs it under launchd.
describe("a Linux Host", () => {
  const base = {
    programArguments: ["/app/.runtime/bin/node", "/app/src/server/main.ts"],
    workingDirectory: "/app",
    logPath: "/logs/server.log",
    env: { K_FACTORY_ALLOWED_LOGIN: "you@example.com", PATH: "/usr/bin:/bin" },
  };

  test("keeps the app, data, units and logs in the usual places on each Host", () => {
    expect(installRoot("darwin", "/Users/owner")).toBe(
      "/Users/owner/Library/Application Support/k-factory",
    );
    expect(installRoot("linux", "/home/owner")).toBe(
      "/home/owner/.local/share/k-factory",
    );
    expect(hostPaths("darwin", "/Users/owner")).toEqual({
      serviceDir: "/Users/owner/Library/LaunchAgents",
      logDir: "/Users/owner/Library/Logs/k-factory",
    });
    expect(hostPaths("linux", "/home/owner")).toEqual({
      serviceDir: "/home/owner/.config/systemd/user",
      logDir: "/home/owner/.local/state/k-factory",
    });
  });

  test("the server's unit stays up, starts with the user's manager and leaves tmux running", () => {
    const server = buildSystemdUnit({ description: "k-factory", ...base });
    expect(server).toContain("Type=simple\n");
    expect(server).toContain("Restart=always\n");
    expect(server).toContain("KillMode=process\n");
    expect(server).toContain(
      'ExecStart="/app/.runtime/bin/node" "/app/src/server/main.ts"\n',
    );
    expect(server).toContain('Environment="K_FACTORY_ALLOWED_LOGIN=you@example.com"\n');
    expect(server).toContain("StandardOutput=append:/logs/server.log\n");
    expect(server).toContain("WantedBy=default.target\n");
  });

  test("the update's unit is a run that ends, started by an hourly timer", () => {
    const update = buildSystemdUnit({
      description: "k-factory update",
      ...base,
      oneshot: true,
    });
    expect(update).toContain("Type=oneshot\n");
    expect(update).not.toContain("Restart=");
    expect(update).not.toContain("[Install]");
    const timer = buildSystemdTimer({
      description: "hourly",
      unit: "k-factory-update.service",
      seconds: 3600,
    });
    expect(timer).toContain("Unit=k-factory-update.service\n");
    expect(timer).toContain("OnActiveSec=3600\n");
    expect(timer).toContain("OnUnitActiveSec=3600\n");
    expect(timer).toContain("WantedBy=timers.target\n");
  });

  test("a path with a quote, a percent or a dollar reaches the program as it is", () => {
    const unit = buildSystemdUnit({
      ...base,
      description: "k-factory",
      programArguments: ['/srv/it\'s "k" 100%/$HOME/node'],
      env: { PATH: "/a%b" },
      logPath: "/logs/100%.log",
    });
    expect(unit).toContain('ExecStart="/srv/it\'s \\"k\\" 100%%/$$HOME/node"\n');
    expect(unit).toContain('Environment="PATH=/a%%b"\n');
    expect(unit).toContain("StandardOutput=append:/logs/100%%.log\n");
  });

  // systemd's own check of the units install writes, where systemd is (GitHub's Linux runners).
  const analyze = spawnSync("systemd-analyze", ["--version"]).status === 0;
  test.runIf(analyze)("systemd accepts the units and the timer as written", () => {
    const dir = mkdtempSync(join(tmpdir(), "kf-units-"));
    const unit = {
      ...base,
      programArguments: ["/bin/true"],
      logPath: join(dir, "k.log"),
    };
    writeFileSync(
      join(dir, "k-factory.service"),
      buildSystemdUnit({ description: "k-factory", ...unit }),
    );
    writeFileSync(
      join(dir, "k-factory-update.service"),
      buildSystemdUnit({ description: "k-factory update", ...unit, oneshot: true }),
    );
    writeFileSync(
      join(dir, "k-factory-update.timer"),
      buildSystemdTimer({
        description: "hourly",
        unit: "k-factory-update.service",
        seconds: 3600,
      }),
    );
    const verified = spawnSync(
      "systemd-analyze",
      [
        "verify",
        "k-factory.service",
        "k-factory-update.service",
        "k-factory-update.timer",
      ],
      { cwd: dir, encoding: "utf8" },
    );
    rmSync(dir, { recursive: true });
    expect(verified.stderr).not.toMatch(/k-factory/);
    expect(verified.status).toBe(0);
  });
});
