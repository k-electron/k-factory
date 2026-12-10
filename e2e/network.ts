import { type AddressInfo, connect, createServer, type Socket } from "node:net";
import type { Page } from "@playwright/test";

/**
 * Passes the terminal's sockets through to the server until `drop()`, which closes the open
 * one and refuses new ones, as a sleeping phone's network would, until `restore()`.
 */
export async function networkSwitch(page: Page) {
  let down = false;
  const open = new Set<{ close(): Promise<void> }>();
  await page.routeWebSocket(/\/api\/terminal\//, (ws) => {
    if (down) {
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
