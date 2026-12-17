/** Puts the server together: the store, tmux, the API, the terminal sockets and the guard. */
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import { serve } from "@hono/node-server";
import { AccessGuard } from "./access-guard.ts";
import { createApp } from "./app.ts";
import { Changes } from "./changes.ts";
import type { InstanceConfig } from "./config.ts";
import { FolderBrowser } from "./folders.ts";
import { GitHub } from "./github.ts";
import { InFlight } from "./in-flight.ts";
import { IssueSync } from "./issue-sync.ts";
import { Moves } from "./moves.ts";
import { Preview, startPreviewServer } from "./preview.ts";
import { Sessions } from "./sessions.ts";
import { Store } from "./store.ts";
import { TerminalSockets } from "./terminal.ts";
import { TmuxDriver } from "./tmux.ts";
import { TranscriptWatches } from "./transcript-watch.ts";
import type { Updater } from "./updater.ts";
import { readLastUpdate, readUpdating, runningCommit } from "./version.ts";

export interface RunningServer {
  port: number;
  /** The Preview's own listener (ticket 654). */
  previewPort: number;
  /**
   * Stops listening, lets the requests already running finish, then releases the database.
   * tmux, and so every Session, runs on.
   */
  stop(): Promise<void>;
}

/**
 * How long a stop waits for requests already running. A Move can wait on gh for a minute; past
 * this, something is stuck and the Store closes anyway.
 */
const STOP_WAIT_MS = 70_000;

export async function startServer(
  config: InstanceConfig,
  options: {
    sessionPollMs?: number;
    /** How long each try to carry on a stopped Session waits after its stop (ADR 0068). */
    carryOnTriesMs?: readonly number[];
    heartbeatMs?: number;
    /** Starts an update run now (ticket 390); none where the Host has no update to start. */
    updater?: Updater;
    /** The tmux driver; tests pass one of their own, to hold a Session's start (#779). */
    tmux?: TmuxDriver;
  } = {},
): Promise<RunningServer> {
  const store = new Store(config.dataDir);
  const tmux = options.tmux ?? new TmuxDriver(config.tmuxSocket);
  const sessions = new Sessions(
    store,
    tmux,
    config.claudeProgram,
    config.claudeConfigDir,
  );
  sessions.typeOwedPrompts();
  const changes = new Changes();
  const requests = new InFlight();
  const issues = new IssueSync(
    store,
    new GitHub(config.ghProgram),
    () => changes.notify(),
    requests,
  );
  const moves = new Moves(store, sessions, issues);
  const transcripts = new TranscriptWatches({
    announce: (id) => changes.transcriptChanged(id),
    locate: (id) => sessions.transcriptFile(id),
  });
  changes.watchSessions(async () => {
    const held = await sessions.held();
    transcripts.seen(held);
    // Each read is also when a Session the plan's limit stopped is carried on (ticket 656).
    if (await sessions.carryOnAfterLimit(held)) changes.notify();
    // And a Session that stopped by itself carries on by itself (ADR 0068).
    if (await sessions.carryOnAfterStop(held, Date.now(), options.carryOnTriesMs))
      changes.notify();
    return held;
  }, options.sessionPollMs ?? 3000);
  const terminals = new TerminalSockets(tmux);
  const guard = new AccessGuard(config.allowedLogin);
  // An update restarts the server, so the commit read at start stays true (#8).
  const running = runningCommit(resolve(import.meta.dirname, "..", ".."));
  const app = createApp({
    store,
    sessions,
    moves,
    issues,
    changes,
    webDir: config.webDir,
    version: () => ({
      running,
      lastUpdate: readLastUpdate(config.dataDir),
      updating: readUpdating(config.dataDir),
      canUpdate: options.updater !== undefined,
    }),
    updater: options.updater,
    transcripts,
    heartbeatMs: options.heartbeatMs,
    claudeConfigDir: config.claudeConfigDir,
    folders: new FolderBrowser(config.folderRoot),
  });

  const preview = new Preview();
  const server = serve({
    fetch: guard.wrapFetch(
      requests.wrap(
        (request) => preview.open(request, config.previewHttpsPort) ?? app.fetch(request),
      ),
    ),
    port: config.port,
    hostname: "127.0.0.1",
  }) as Server;
  server.on(
    "upgrade",
    guard.wrapUpgrade((request, socket, head) => {
      const target = TerminalSockets.match(request);
      if (target === undefined) {
        socket.destroy();
        return;
      }
      terminals.handleUpgrade(request, socket, head, target);
    }),
  );
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  const previewServer = await startPreviewServer(
    config.previewPort,
    guard,
    preview,
  ).catch((error: unknown) => {
    server.close();
    throw error;
  });

  let stopping: Promise<void> | undefined;
  return {
    port: (server.address() as AddressInfo).port,
    previewPort: (previewServer.address() as AddressInfo).port,
    stop() {
      stopping ??= (async () => {
        changes.stop();
        transcripts.stop();
        await sessions.close();
        terminals.closeAll();
        await new Promise<void>((resolve) => {
          server.close(() => resolve());
          server.closeAllConnections();
        });
        await new Promise<void>((resolve) => {
          previewServer.close(() => resolve());
          previewServer.closeAllConnections();
        });
        // A request whose connection was just dropped still runs: a Move may be waiting on
        // gh, and an Idea just added may still be opening its Issue. The Store closes once
        // each has finished writing.
        await requests.settled(STOP_WAIT_MS);
        store.close();
      })();
      return stopping;
    },
  };
}
