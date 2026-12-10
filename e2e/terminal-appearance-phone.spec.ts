import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/**
 * #125: the terminal draws in Primer's terminal palette for the colour scheme shown, in Monaspace
 * Neon at 13 px, and swaps the palette in place when the Device switches: the screen stays and no
 * new socket opens.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Primer's terminal background and red (ANSI 1), light and dark, from the #78 prototype. */
const PRIMER = {
  light: { background: "rgb(255, 255, 255)", red: "rgb(207, 34, 46)" },
  dark: { background: "rgb(13, 17, 23)", red: "rgb(255, 123, 114)" },
};

/** What the terminal shows: its background, the colour of the red text, and its font. */
function terminalLook(page: Page) {
  return page.evaluate<{
    background: string;
    red: string;
    font: string;
    size: string;
  }>(`(() => {
    const rows = document.querySelector(".xterm-rows");
    const red = [...rows.querySelectorAll("span")].find((span) => span.textContent === "red-mark");
    return {
      background: getComputedStyle(document.querySelector(".xterm-scrollable-element")).backgroundColor,
      red: red ? getComputedStyle(red).color : "",
      font: getComputedStyle(rows).fontFamily,
      size: getComputedStyle(rows).fontSize,
    };
  })()`);
}

test("the terminal swaps Primer's palette in place when the Device switches", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  const sockets: string[] = [];
  page.on("websocket", (socket) => sockets.push(socket.url()));
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "/red");
  await expect(page.locator(".xterm-rows")).toContainText("red-mark");

  expect(await terminalLook(page)).toEqual({
    ...PRIMER.light,
    font: expect.stringMatching(/^"?Monaspace Neon/),
    size: "13px",
  });
  const socketsBefore = sockets.length;
  const clientsBefore = await h.clients();

  await page.emulateMedia({ colorScheme: "dark" });
  await expect
    .poll(async () => (await terminalLook(page)).background)
    .toBe(PRIMER.dark.background);
  expect((await terminalLook(page)).red).toBe(PRIMER.dark.red);
  await expect(page.locator(".xterm-rows")).toContainText("/grill-with-docs");
  await expect(page.locator(".xterm-rows")).toContainText("red-mark");
  expect(sockets.length).toBe(socketsBefore);
  expect(await h.clients()).toBe(clientsBefore);
});

test("the terminal's font is preloaded from the Host, with its licence beside it", async ({
  page,
}) => {
  await page.goto(h.base);
  const href = await page
    .locator('link[rel="preload"][as="font"][href*="MonaspaceNeon-Regular"]')
    .getAttribute("href");
  expect(href).toMatch(/^\/assets\/MonaspaceNeon-Regular-.+\.woff2$/);
  expect((await page.request.get(`${h.base}${href}`)).status()).toBe(200);
  const licence = await page.request.get(`${h.base}/licences/monaspace-OFL.txt`);
  expect(await licence.text()).toContain("SIL OPEN FONT LICENSE");
});
