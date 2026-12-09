import { expect, type Page } from "@playwright/test";
import type { Harness } from "../test/harness.ts";

/** Lines the stand-in prints: far more than one screen of scrollback. */
export const PRINTED = 300;

/**
 * Opens a Grill Session for a fresh Idea, has the stand-in print `PRINTED` numbered lines,
 * and returns the Session's id once the last one shows.
 */
export async function sessionWithScrollback(h: Harness, page: Page): Promise<string> {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Dark mode" });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  await page.getByLabel("Stage").click();
  await page.getByRole("option", { name: "Grill" }).click();
  await expect(page).toHaveURL(/\/s\//);
  const sessionId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  const rows = page.locator(".xterm-rows");
  await expect(rows).toContainText("/grill-with-docs");
  await h.send(sessionId, `/print ${PRINTED}`);
  await expect(rows).toContainText(`line-${PRINTED}-end`);
  await expect(rows).not.toContainText("line-003-end");
  return sessionId;
}

/** The height in CSS pixels of one terminal row. */
export function lineHeight(page: Page): Promise<number> {
  return page.evaluate<number>(
    `document.querySelector(".xterm-screen").clientHeight /
       document.querySelectorAll(".xterm-rows > div").length`,
  );
}

/** One finger on the terminal, driven through the browser's own touch input. */
export async function finger(page: Page) {
  const box = await page.locator(".xterm-screen").boundingBox();
  if (!box) throw new Error("The terminal is not on screen");
  const x = box.x + box.width / 2;
  const top = box.y + 60;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  return { top, touch };
}
