import { writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 654 (ADR 0064): the dev server a Session started opens on the phone. The Reading
 * view's link to the Host's loopback goes through k-factory to the Preview; `tailscale serve`'s
 * part, HTTPS on the tailnet name, is stood in for by a route to the Preview's listener.
 */
let h: Harness;
let app: Server;
let sentTo: string[];

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  app = createServer((_request, response) => {
    response.setHeader("content-type", "text/html");
    response.end(
      "<!doctype html><title>Made-up app</title><h1>The made-up app, running</h1>",
    );
  });
  await new Promise<void>((done) => app.listen(0, "127.0.0.1", done));
  writeFileSync(
    join(h.root, "claude-log", "devserver-port"),
    String((app.address() as AddressInfo).port),
  );
  // The browser follows k-factory's redirect to the Preview's tailnet address, HTTPS on port
  // 10000, where tailscale serve hands it to the Preview's listener. Playwright routes no
  // redirect, so this stands in for both: it keeps where k-factory sent the browser and answers
  // with what the Preview's listener serves there.
  sentTo = [];
  await context.route("**/preview/**", async (route) => {
    const answer = await route.fetch({ maxRedirects: 0 });
    const location = answer.headers().location ?? "";
    sentTo.push(location);
    const there = new URL(location);
    await route.fulfill({
      response: await route.fetch({
        url: `http://127.0.0.1:${h.server.previewPort}${there.pathname}${there.search}`,
      }),
    });
  });
});

test.afterEach(async () => {
  await new Promise<void>((done) => app.close(() => done()));
  await h.close();
});

test("a dev server's address in the Reading view opens the running app through the Preview", async ({
  page,
}) => {
  const port = (app.address() as AddressInfo).port;
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "/transcript devserver");
  await expect(page.locator(".xterm-rows")).toContainText("wrote transcript");
  await page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" })
    .click();

  const link = page
    .getByRole("region", { name: "Reading view" })
    .getByRole("link", { name: `http://localhost:${port}/` });
  await expect(link).toHaveAttribute("href", `/preview/${port}/`);
  await expect(link).toHaveAttribute("target", "_blank");

  const [tab] = await Promise.all([page.waitForEvent("popup"), link.click()]);
  await expect(
    tab.getByRole("heading", { name: "The made-up app, running" }),
  ).toBeVisible();
  expect(sentTo).toEqual(["https://127.0.0.1:10000/"]);
});
