/**
 * Seam 1: the server, driven over HTTP and WebSocket exactly as a browser behind `tailscale
 * serve` would, with real tmux on a throwaway socket and a stand-in for `claude`.
 */

import { execFile } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";
import { isRead } from "../src/server/access-guard.ts";
import { type RunningServer, startServer } from "../src/server/server.ts";
import { TmuxDriver } from "../src/server/tmux.ts";
import type { Updater } from "../src/server/updater.ts";
import {
  markStep,
  recordUpdate,
  runningCommit,
  UPDATE_LOCK,
} from "../src/server/version.ts";
import type { AppState } from "../src/shared/api.ts";
import { ghCalls } from "./fixtures/fake-repo.ts";
import { type Launch, readLaunches } from "./fixtures/launch-log.ts";

export const LOGIN = "owner@example.com";

/** The longest a call to the test server or to tmux may take before it fails, named. */
const HARNESS_WAIT_MS = 15_000;

export interface Harness {
  base: string;
  root: string;
  /** A project folder that exists, for Workspaces. */
  project: string;
  /** The Owner's own Claude Code settings folder, as `CLAUDE_CONFIG_DIR` would name it. */
  claudeConfigDir: string;
  server: RunningServer;
  tmux: TestTmux;
  api<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<{ status: number; body: T }>;
  state(): Promise<AppState>;
  /** Every launch of the stand-in `claude`: its arguments, folder and typed lines. */
  launches(): Launch[];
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
  /**
   * What the stand-in for launchd's update does at its next run (ticket 390): moves to `to`, or
   * finds main already there without one; with `answers: false` the new version doesn't answer
   * and the run goes back; with `refuse`, the run can't be started at all. A run holds at
   * building and testing until the returned release is called. Needs `updates` at start.
   */
  nextUpdate(plan: UpdatePlan): () => void;
  /** Keeps the stand-in's `/compact` from finishing until the returned function is called. */
  holdCompaction(): () => void;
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
   * Kills k-factory now, as when the Host dies (#787): the database keeps only what was
   * written so far, and work still running is lost, though gh calls already sent go on to
   * GitHub. `release` frees what holds those calls; it starts again over the same tmux socket.
   */
  crash(release?: () => void): Promise<void>;
  /**
   * Stops k-factory, as when the Host goes away, and returns how to start it again on the same
   * port, so a page left open can find it again (ticket 171).
   */
  down(): Promise<() => Promise<void>>;
  close(): Promise<void>;
}

export interface UpdatePlan {
  to?: string;
  answers?: boolean;
  refuse?: string;
}

let counter = 0;

/** The tmux driver, with the asks of tmux that only tests make. */
export class TestTmux extends TmuxDriver {
  override paneTarget(id: string): string {
    return super.paneTarget(id);
  }

  /** Whether tmux still holds the Session, running or Exited. */
  async hasSession(id: string): Promise<boolean> {
    return (await this.held()).has(id);
  }

  /** How many lines Session `id`'s pane is scrolled back into scrollback; 0 at the live screen. */
  async scrollPosition(id: string): Promise<number> {
    const out = await this.run([
      "display-message",
      "-p",
      "-t",
      this.paneTarget(id),
      "#{scroll_position}",
    ]);
    return Number(out.trim() || 0);
  }

  private startGate: Promise<void> | null = null;
  /** How many new Sessions wait at their start while starts are held. */
  startsHeld = 0;

  /** Holds every new Session just before tmux starts it, until the returned call releases them. */
  holdStarts(): () => void {
    let release = () => {};
    this.startGate = new Promise((done) => {
      release = done;
    });
    return () => {
      this.startGate = null;
      release();
    };
  }

  override async createSession(
    id: string,
    folder: string,
    program: string,
    args: readonly string[],
  ): Promise<void> {
    if (this.startGate) {
      this.startsHeld++;
      await this.startGate;
    }
    return super.createSession(id, folder, program, args);
  }

  /** Ends the tmux server and every Session on this socket, to clean up. */
  async killServer(): Promise<void> {
    try {
      await this.run(["kill-server"]);
    } catch {
      // No server.
    }
  }
}

export async function startHarness(
  options: {
    webDir?: string;
    ghProgram?: string;
    sessionPollMs?: number;
    /** How often a quiet changes stream says `heartbeat` (ticket 171); the Host's own by default. */
    heartbeatMs?: number;
    /** A stand-in for launchd's update, as on an Installed Host (ticket 390); none by default. */
    updates?: boolean;
    /**
     * Whether a Session that stops by itself carries on by itself (ADR 0068). Off by default,
     * so a test can stop a Session and look at it.
     */
    carryOnAfterStop?: boolean;
    /** How long each try to carry one on waits after its stop is seen; short by default. */
    carryOnTriesMs?: number[];
  } = {},
): Promise<Harness> {
  // Its real path: on macOS the temp folder is under /var, a link to /private/var, and the
  // programs it starts report their folder by its real path (ticket 389).
  const root = realpathSync(mkdtempSync(join(tmpdir(), "kf-test-")));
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
        // The Preview's own listener, on a port of its own (ticket 654).
        previewPort: 0,
        previewHttpsPort: 10000,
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
      {
        sessionPollMs: options.sessionPollMs ?? 200,
        carryOnTriesMs: options.carryOnTriesMs ?? [300, 600, 900],
        heartbeatMs: options.heartbeatMs,
        updater: options.updates ? updater : undefined,
        tmux,
      },
    );
  // The stand-in for launchd's update (ticket 390). It does what `k-factory update` does, in
  // its order and through the same functions: asked, it answers at once and runs beside the
  // server; it takes the lock and says each step; it restarts the server on the same port,
  // tmux untouched; it writes the record once the server answers, then frees the lock.
  const dataDir = join(root, "data");
  let plan: UpdatePlan = {};
  let held: Promise<void> = Promise.resolve();
  const updater: Updater = {
    async start() {
      if (plan.refuse !== undefined) throw new Error(plan.refuse);
      setTimeout(() => void update(plan), 0);
    },
  };
  const restartOnSamePort = async () => {
    const { port } = server;
    await server.stop();
    server = await boot(port);
  };
  const update = async ({ to, answers = true }: UpdatePlan) => {
    const lock = join(dataDir, UPDATE_LOCK);
    mkdirSync(lock);
    const from = runningCommit(resolve(import.meta.dirname, ".."))?.commit ?? "abc1234";
    markStep(dataDir, "fetch", Date.now());
    await pause(300);
    if (to === undefined) {
      recordUpdate(dataDir, { at: Date.now(), outcome: "up-to-date", from });
    } else {
      markStep(dataDir, "build", Date.now());
      await held;
      await pause(300);
      markStep(dataDir, "restart", Date.now());
      await restartOnSamePort();
      if (answers) {
        recordUpdate(dataDir, { at: Date.now(), outcome: "updated", from, to });
      } else {
        // The new version didn't answer: the run goes back and starts the server again.
        markStep(dataDir, "back", Date.now());
        await pause(300);
        await restartOnSamePort();
        recordUpdate(dataDir, {
          at: Date.now(),
          outcome: "failed",
          from,
          to,
          running: from,
          reason: `the server did not answer after moving to ${to}, so it went back to ${from}`,
        });
      }
    }
    rmSync(lock, { recursive: true, force: true });
  };
  const tmux = new TestTmux(socket);
  let server = await boot();
  let base = `http://127.0.0.1:${server.port}`;

  const api: Harness["api"] = async (method, path, body) => {
    const response = await fetch(base + path, {
      method,
      // A call the test server never answers fails here, naming itself, rather than using up
      // the test's time with nothing to say which wait it was (issue 536).
      signal: AbortSignal.timeout(HARNESS_WAIT_MS),
      headers: {
        "tailscale-user-login": LOGIN,
        // A browser sends Origin with every write, and the guard refuses a write without it.
        ...(isRead(method) ? {} : { origin: base }),
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch((error: unknown) => {
      if (error instanceof Error && error.name === "TimeoutError")
        throw new Error(`${method} ${path} had no answer in ${HARNESS_WAIT_MS} ms`);
      throw error;
    });
    const text = await response.text();
    return { status: response.status, body: (text ? JSON.parse(text) : null) as never };
  };

  if (!options.carryOnAfterStop) {
    await api("PUT", "/api/settings", { carryOnAfterStop: false });
  }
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
      return readLaunches(log);
    },
    async send(sessionId, line) {
      const target = tmux.paneTarget(sessionId);
      const sendKeys = (...keys: string[]) =>
        promisify(execFile)("tmux", ["-L", socket, "send-keys", "-t", target, ...keys], {
          timeout: HARNESS_WAIT_MS,
        });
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
    nextUpdate(next) {
      plan = next;
      let release: () => void = () => {};
      held = new Promise<void>((resolve) => {
        release = resolve;
      });
      return release;
    },
    holdCompaction() {
      const hold = join(log, "hold-compact");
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
    async crash(release = () => {}) {
      const db = join(dataDir, "k-factory.db");
      const kept = join(root, "crashed.db");
      rmSync(kept, { force: true });
      const copy = new DatabaseSync(db);
      copy.exec(`VACUUM INTO '${kept}'`);
      copy.close();
      // The old server finishes in the background, as GitHub does; what it writes is thrown away.
      release();
      await server.stop();
      for (const file of [db, `${db}-wal`, `${db}-shm`]) rmSync(file, { force: true });
      renameSync(kept, db);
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
      // Killing tmux returns before the programs in its panes have ended, and one caught
      // mid-write would put files back into the folder as it goes (ticket 613).
      const panes = await panePids(socket);
      await tmux.killServer();
      await eventually(() => {
        const running = panes.filter(groupRuns);
        if (running.length > 0)
          throw new Error(`panes still running: ${running.join(", ")}`);
      });
      rmSync(root, { recursive: true, force: true });
    },
  };
}

/** The process of each pane on tmux socket `socket`, none when it has no server. */
async function panePids(socket: string): Promise<number[]> {
  try {
    const { stdout } = await promisify(execFile)("tmux", [
      "-L",
      socket,
      "list-panes",
      "-a",
      "-F",
      "#{pane_pid}",
    ]);
    return stdout.split("\n").filter(Boolean).map(Number);
  } catch {
    return [];
  }
}

/**
 * Whether any process of the group `pid` leads still runs. tmux starts each pane's process as
 * the leader of its own group, and what that process starts stays in the group.
 */
function groupRuns(pid: number): boolean {
  try {
    process.kill(-pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ESRCH";
  }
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
