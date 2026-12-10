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
