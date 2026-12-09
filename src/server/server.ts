/** Puts the server together: the store, tmux, the API, the terminal sockets and the guard. */
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { serve } from "@hono/node-server";
import { AccessGuard } from "./access-guard.ts";
import { createApp } from "./app.ts";
import { Changes } from "./changes.ts";
import type { InstanceConfig } from "./config.ts";
import { IssueTracker } from "./issues.ts";
import { Moves } from "./moves.ts";
import { Sessions } from "./sessions.ts";
import { Store } from "./store.ts";
import { TerminalSockets } from "./terminal.ts";
import { TmuxDriver } from "./tmux.ts";

export interface RunningServer {
  port: number;
  /** Stops listening and releases the database. tmux, and so every Session, runs on. */
  stop(): Promise<void>;
}

export async function startServer(
  config: InstanceConfig,
  options: { sessionPollMs?: number } = {},
): Promise<RunningServer> {
  const store = new Store(config.dataDir);
  const tmux = new TmuxDriver(config.tmuxSocket);
  const sessions = new Sessions(store, tmux, config.claudeProgram);
  const moves = new Moves(store, sessions, new IssueTracker(config.ghProgram));
  const changes = new Changes();
  changes.watchSessions(tmux, options.sessionPollMs ?? 3000);
  const terminals = new TerminalSockets(tmux);
  const guard = new AccessGuard(config.allowedLogin);
  const app = createApp({ store, sessions, moves, changes, webDir: config.webDir });

  const server = serve({
    fetch: guard.wrapFetch(app.fetch),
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

  let stopping: Promise<void> | undefined;
  return {
    port: (server.address() as AddressInfo).port,
    stop() {
      stopping ??= (async () => {
        changes.stop();
        terminals.closeAll();
        await new Promise<void>((resolve) => {
          server.close(() => resolve());
          server.closeAllConnections();
        });
        store.close();
      })();
      return stopping;
    },
  };
}
