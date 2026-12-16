import { type AddressInfo, connect, createServer, type Socket } from "node:net";
import type { Page } from "@playwright/test";

/**
 * Passes the terminal's sockets through to the server until `drop()`, which closes the open
 * one and refuses new ones, as a sleeping phone's network would, until `restore()`.
 */
export async function networkSwitch(page: Page) {
  let down = false;
  let refused = 0;
  const open = new Set<{ close(): Promise<void> }>();
  await page.routeWebSocket(/\/api\/terminal\//, (ws) => {
    if (down) {
      refused += 1;
      void ws.close();
      return;
    }
    ws.connectToServer();
    open.add(ws);
    ws.onClose(() => open.delete(ws));
  });
  return {
    async drop() {
      down = true;
      for (const ws of open) await ws.close();
    },
    restore() {
      down = false;
    },
    /** How many connections were refused while the network was down. */
    refused() {
      return refused;
    },
  };
}

/** Sets what the page reports as its visibility, and tells it, as iOS does around a sleep. */
export const showThePage = (page: Page, visibility: "visible" | "hidden") =>
  page.evaluate(`Object.defineProperty(document, "visibilityState", { value: "${visibility}", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"))`);

/**
 * A way to the server whose network can vanish without closing anything (ticket 171): until
 * `silence()` it passes every byte through; then it holds every connection open, old and new,
 * passing nothing, as a network that went away under an open stream does. `restore()` drops
 * what it held and lets new connections through again.
 */
export async function silentLink(port: number) {
  let silent = false;
  const held = new Set<Socket>();
  const proxy = createServer((client) => {
    held.add(client);
    client.on("close", () => held.delete(client));
    client.on("error", () => {});
    if (silent) return;
    const server = connect(port, "127.0.0.1");
    server.on("error", () => client.destroy());
    client.on("close", () => server.destroy());
    server.on("close", () => client.destroy());
    client.pipe(server);
    server.pipe(client);
    held.add(server);
    server.on("close", () => held.delete(server));
  });
  await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
  return {
    base: `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`,
    silence() {
      silent = true;
      for (const socket of held) {
        socket.unpipe();
        socket.pause();
      }
    },
    restore() {
      silent = false;
      for (const socket of held) socket.destroy();
    },
    async close() {
      for (const socket of held) socket.destroy();
      await new Promise((resolve) => proxy.close(resolve));
    },
  };
}

/**
 * Passes the terminal's sockets through to the server until `silence()`, which stops passing
 * anything on the sockets open then, without closing them: the page's socket stays open and
 * dead, as iOS leaves one after a sleep (ticket 392). `toPage` alone keeps passing what the
 * page sends, so the server has the keys but the page hears nothing back. Sockets opened later
 * pass everything. `opened()` counts the sockets the page has opened.
 */
export async function sleepableSockets(page: Page) {
  let opened = 0;
  const live: { silence(toServer: boolean): void }[] = [];
  await page.routeWebSocket(/\/api\/terminal\//, (ws) => {
    opened += 1;
    const server = ws.connectToServer();
    let toServer = true;
    let toPage = true;
    ws.onMessage((message) => {
      if (toServer) server.send(message);
    });
    server.onMessage((message) => {
      if (toPage) ws.send(message);
    });
    live.push({
      silence(both) {
        toPage = false;
        if (both) toServer = false;
      },
    });
  });
  return {
    opened: () => opened,
    silence({ toPage = false }: { toPage?: boolean } = {}) {
      for (const socket of live.splice(0)) socket.silence(!toPage);
    },
  };
}
