/**
 * Seam 1: the server, driven over HTTP and WebSocket exactly as a browser behind `tailscale
 * serve` would, with real tmux on a throwaway socket and a stand-in for `claude`.
 */

import { execFile } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { isRead } from "../src/server/access-guard.ts";
import { type RunningServer, startServer } from "../src/server/server.ts";
import { TmuxDriver } from "../src/server/tmux.ts";
import type { AppState } from "../src/shared/api.ts";
import { ghCalls } from "./fixtures/fake-repo.ts";

export const LOGIN = "owner@example.com";

export interface Harness {
  base: string;
  root: string;
  /** A project folder that exists, for Workspaces. */
  project: string;
  /** The Owner's own Claude Code settings folder, as `CLAUDE_CONFIG_DIR` would name it. */
  claudeConfigDir: string;
  server: RunningServer;
  tmux: TmuxDriver;
  api<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<{ status: number; body: T }>;
  state(): Promise<AppState>;
  /** Every launch of the stand-in `claude`: its arguments, folder and typed lines. */
  launches(): Array<{
    /** The stand-in's process id, to kill it as a crash would. */
    pid: number;
    args: string[];
    cwd: string;
    advisorDisabled: string;
    /** CLAUDE_CODE_NO_FLICKER as the program saw it; "" when unset. */
    noFlicker: string;
    input: string;
    /** Each bracketed paste it got, whole. */
    pastes: string[];
    /** The JSON it last gave the status line command; "" before it ran one (ticket 166). */
    statusLineInput: string;
    /** What the status line command printed, every run together. */
    statusLineOutput: string;
  }>;
  /** Clears Claude Code's input in a Session, types `line` and presses Enter. */
  send(sessionId: string, line: string): Promise<void>;
  /** What a Session's pane shows, scrollback included. */
  screen(sessionId: string): Promise<string>;
  /** How many columns tmux gives `text`, as it lays it out in a pane (#50). */
  tmuxWidth(text: string): Promise<number>;
  /** How many tmux clients are attached, across every Session: one per terminal socket. */
  clients(): Promise<number>;
  /** A Session's pane size in tmux, in columns and rows. */
  paneSize(sessionId: string): Promise<{ cols: number; rows: number }>;
  /** How many lines up into scrollback a Session's pane is scrolled: 0 at the live screen. */
  scrollPosition(sessionId: string): Promise<number>;
  /** Every run of the stand-in `gh`: its arguments, folder and, once answered, its HTTP status. */
  ghCalls(): Array<{ args: string[]; cwd: string; status?: number }>;
  /** Deletes what the stand-in saved of `conversation`, as if Claude Code's transcript went. */
  loseConversation(conversation: string): void;
  /** Keeps the stand-in from reporting it is ready until the returned function is called. */
  holdReady(): () => void;
  /** Makes the fake gh wait until the returned release is called, like a slow network. */
  holdGh(): () => void;
  /**
   * Stops k-factory and starts it again over the same database and tmux socket. With
   * `reboot`, the tmux server goes too, as when the Host restarts.
   */
  restart(options?: { reboot?: boolean }): Promise<void>;
  /**
   * Stops k-factory, as when the Host goes away, and returns how to start it again on the same
   * port, so a page left open can find it again (ticket 171).
   */
  down(): Promise<() => Promise<void>>;
  close(): Promise<void>;
}

let counter = 0;

export async function startHarness(
  options: {
    webDir?: string;
    ghProgram?: string;
    sessionPollMs?: number;
    /** How often a quiet changes stream says `heartbeat` (ticket 171); the Host's own by default. */
    heartbeatMs?: number;
  } = {},
): Promise<Harness> {
  const root = mkdtempSync(join(tmpdir(), "kf-test-"));
  const project = join(root, "projects", "alpha");
  const log = join(root, "claude-log");
  const claudeConfigDir = join(root, "claude-config");
  mkdirSync(project, { recursive: true });
  mkdirSync(claudeConfigDir);
  mkdirSync(log);
  process.env.KF_TEST_LOG = log;
  const socket = `kf-test-${process.pid}-${counter++}`;
  const boot = (port = 0) =>
    startServer(
      {
        port,
        dataDir: join(root, "data"),
        tmuxSocket: socket,
        allowedLogin: LOGIN,
        claudeProgram: resolve("test/fixtures/fake-claude.mjs"),
        claudeConfigDir,
        // The harness's own folder stands in for Home, the folder picker's root (ticket 7).
        folderRoot: root,
        ghProgram: options.ghProgram ?? resolve("test/fixtures/fake-gh.mjs"),
        webDir: options.webDir ?? join(root, "no-web"),
      },
      { sessionPollMs: options.sessionPollMs ?? 200, heartbeatMs: options.heartbeatMs },
    );
  let server = await boot();
  let base = `http://127.0.0.1:${server.port}`;
  const tmux = new TmuxDriver(socket);

  const api: Harness["api"] = async (method, path, body) => {
    const response = await fetch(base + path, {
      method,
      headers: {
        "tailscale-user-login": LOGIN,
        // A browser sends Origin with every write, and the guard refuses a write without it.
        ...(isRead(method) ? {} : { origin: base }),
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: (text ? JSON.parse(text) : null) as never };
  };

  return {
    get base() {
      return base;
    },
    root,
    project,
    claudeConfigDir,
    get server() {
      return server;
    },
    tmux,
    api,
    async state() {
      return (await api<AppState>("GET", "/api/state")).body;
    },
    ghCalls() {
      return ghCalls(log);
    },
    loseConversation(conversation) {
      rmSync(join(log, `conversation-${conversation}`), { force: true });
      rmSync(join(log, "transcripts", `${conversation}.jsonl`), { force: true });
    },
    launches() {
      return readdirSync(log)
        .filter((file) => file.endsWith(".args"))
        .sort((a, b) => statSync(join(log, a)).mtimeMs - statSync(join(log, b)).mtimeMs)
        .map((file) => {
          const pid = file.slice(0, -".args".length);
          const read = (suffix: string) => {
            try {
              return readFileSync(join(log, pid + suffix), "utf8");
            } catch {
              return "";
            }
          };
          return {
            pid: Number(pid),
            args: read(".args").split("\0").slice(0, -1),
            cwd: read(".cwd").trim(),
            /** CLAUDE_CODE_DISABLE_ADVISOR_TOOL as the program saw it; "" when unset. */
            advisorDisabled: read(".advisor"),
            noFlicker: read(".noflicker"),
            input: read(".input"),
            pastes: read(".pastes")
              .split("\n")
              .filter(Boolean)
              .map((line) => JSON.parse(line) as string),
            statusLineInput: read(".statusline-input"),
            statusLineOutput: read(".statusline-output"),
          };
        });
    },
    async send(sessionId, line) {
      const target = tmux.paneTarget(sessionId);
      const sendKeys = (...keys: string[]) =>
        promisify(execFile)("tmux", ["-L", socket, "send-keys", "-t", target, ...keys]);
      await sendKeys("C-u");
      await sendKeys("-l", line);
      await sendKeys("Enter");
    },
    screen(sessionId) {
      return tmux.capture(sessionId);
    },
    async tmuxWidth(text) {
      // Prints `text` in a throwaway pane and reads where tmux's cursor ends up, so joined
      // emoji count as tmux's grid lays them out (its `#{w:}` format counts each part).
      const run = (...args: string[]) =>
        promisify(execFile)("tmux", ["-u", "-L", socket, ...args]);
      const probe = "width-probe";
      await run(
        "new-session",
        "-d",
        "-s",
        probe,
        "-x",
        "80",
        "-y",
        "5",
        "--",
        "sh",
        "-c",
        'printf %s "$0"; sleep 60',
        text,
      );
      try {
        return await eventually(async () => {
          const { stdout } = await run(
            "display-message",
            "-p",
            "-t",
            probe,
            "#{cursor_x}",
          );
          const width = Number(stdout.trim());
          if (width === 0) throw new Error("nothing printed yet");
          return width;
        });
      } finally {
        await run("kill-session", "-t", probe);
      }
    },
    async clients() {
      const { stdout } = await promisify(execFile)("tmux", [
        "-L",
        socket,
        "list-clients",
      ]);
      return stdout.split("\n").filter(Boolean).length;
    },
    async paneSize(sessionId) {
      const { stdout } = await promisify(execFile)("tmux", [
        "-L",
        socket,
        "display-message",
        "-p",
        "-t",
        tmux.paneTarget(sessionId),
        "#{pane_width} #{pane_height}",
      ]);
      const [cols, rows] = stdout.trim().split(" ").map(Number);
      return { cols: cols ?? 0, rows: rows ?? 0 };
    },
    scrollPosition(sessionId) {
      return tmux.scrollPosition(sessionId);
    },
    holdGh() {
      const hold = join(project, "gh-hold");
      writeFileSync(hold, "");
      return () => rmSync(hold, { force: true });
    },
    holdReady() {
      const hold = join(log, "hold-ready");
      writeFileSync(hold, "");
      return () => rmSync(hold, { force: true });
    },
    async restart({ reboot = false } = {}) {
      await server.stop();
      if (reboot) await tmux.killServer();
      server = await boot();
      base = `http://127.0.0.1:${server.port}`;
    },
    async down() {
      await server.stop();
      const { port } = server;
      return async () => {
        server = await boot(port);
      };
    },
    async close() {
      await server.stop();
      await tmux.killServer();
      rmSync(root, { recursive: true, force: true });
    },
  };
}

export const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Waits until `check` stops throwing, or fails with its last error after `timeoutMs`. */
export async function eventually<T>(
  check: () => T | Promise<T>,
  timeoutMs = 5000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      return await check();
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
}
