/**
 * The stand-ins the macOS Host run puts on PATH (ticket 389, scripts/ci-macos-host.sh) answer
 * the way `k-factory` reads Tailscale and Claude Code, so a failure there is k-factory's.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { parseTailscaleStatus } from "../scripts/install-lib.ts";
import {
  findOwnEntries,
  readServeConfig,
  serveOffArgs,
  servePublishArgs,
} from "../scripts/tailscale-serve.ts";
import { versionOf } from "../src/server/claude-code.ts";

const host = resolve("test/fixtures/host");
const tailscale = join(host, "tailscale");
let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kf-host-"));
  process.env.K_FACTORY_CI_SERVE_STATE = join(dir, "serve.json");
});

afterEach(() => {
  delete process.env.K_FACTORY_CI_SERVE_STATE;
  rmSync(dir, { recursive: true, force: true });
});

test("the Tailscale stand-in names a placeholder login and node", () => {
  const status = parseTailscaleStatus(
    execFileSync(tailscale, ["status", "--json"], { encoding: "utf8" }),
  );
  expect(status).toEqual({ login: "owner@example.com", dnsName: "host.example.ts.net" });
});

test("the Tailscale stand-in publishes and takes down what install and uninstall ask", () => {
  expect(readServeConfig(tailscale).entries).toEqual([]);
  execFileSync(tailscale, servePublishArgs(8443, 7780));
  const [own, ...more] = findOwnEntries(readServeConfig(tailscale), 7780);
  expect(own?.port).toBe(8443);
  expect(more).toEqual([]);
  if (own) execFileSync(tailscale, serveOffArgs(own));
  expect(readServeConfig(tailscale).entries).toEqual([]);
});

test("the Tailscale stand-in keeps k-factory's entry and its Preview's side by side (ticket 654)", () => {
  execFileSync(tailscale, servePublishArgs(8443, 7780));
  execFileSync(tailscale, servePublishArgs(10000, 7781));
  const serve = readServeConfig(tailscale);
  expect(findOwnEntries(serve, 7780).map((entry) => entry.port)).toEqual([8443]);
  expect(findOwnEntries(serve, 7781).map((entry) => entry.port)).toEqual([10000]);
  for (const entry of serve.entries) execFileSync(tailscale, serveOffArgs(entry));
  expect(readServeConfig(tailscale).entries).toEqual([]);
});

test("the Claude Code stand-in answers its version", () => {
  const printed = execFileSync(join(host, "claude"), ["--version"], { encoding: "utf8" });
  expect(versionOf(printed)).toBe("0.0.0");
});

test("the Claude Code stand-in runs a Session under the Host's Node (ticket 527)", async () => {
  // The Node of the Host docs/setup.md installs, by its path under a made-up home.
  const bin = join(
    dir,
    "home",
    "Library",
    "Application Support",
    "k-factory",
    "app",
    ".runtime",
    "bin",
  );
  mkdirSync(bin, { recursive: true });
  symlinkSync(process.execPath, join(bin, "node"));
  const socket = `kf-host-claude-${process.pid}`;
  const log = join(dir, "claude-log");
  try {
    execFileSync("tmux", [
      "-L",
      socket,
      "new-session",
      "-d",
      "-s",
      "s",
      "-x",
      "80",
      "-y",
      "20",
      "--",
      "env",
      `HOME=${join(dir, "home")}`,
      `KF_TEST_LOG=${log}`,
      join(host, "claude"),
      "--session-id",
      "00000000-0000-4000-8000-000000000001",
    ]);
    const screen = () =>
      execFileSync("tmux", ["-L", socket, "capture-pane", "-p", "-t", "s"], {
        encoding: "utf8",
      });
    await expect.poll(screen, { timeout: 10_000 }).toContain("fake claude ready");
  } finally {
    execFileSync("tmux", ["-L", socket, "kill-server"]);
  }
});
