import type { Page } from "@playwright/test";

/** The terminal's font (#125), for specs that measure its cells or hold its file back. */
export const TERMINAL_FONT = {
  family: /Monaspace Neon/,
  file: /MonaspaceNeon-.*\.woff2$/,
};

/**
 * What the terminal on `page` measures: one cell's width in its font, the screen's width, and
 * how many rows it shows.
 */
export function terminalCells(
  page: Page,
): Promise<{ cell: number; screen: number; rows: number }> {
  return page.locator(".xterm-screen").evaluate((element) => {
    const canvas = element.ownerDocument.createElement("canvas").getContext("2d");
    if (!canvas) throw new Error("no canvas");
    canvas.font = '13px "Monaspace Neon"';
    return {
      cell: canvas.measureText("W").width,
      screen: element.clientWidth,
      rows: element.parentElement?.querySelectorAll(".xterm-rows > div").length ?? 0,
    };
  });
}
