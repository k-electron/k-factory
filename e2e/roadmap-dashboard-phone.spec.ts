/**
 * Ticket 577: the roadmap dashboard served from the repo. The page opens on Roadmap, has the
 * cloud page's views by their names, loads nothing from elsewhere, and says at the top when
 * nothing has checked GitHub for more than 10 minutes.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { writeRoadmap } from "../scripts/roadmap/generate.ts";
import { assemble, type Inputs, type RawIssue } from "../scripts/roadmap/model.ts";
import { listenLoopback, roadmapServer } from "../scripts/roadmap/serve.ts";

let dir: string;
let server: Server;
let base: string;

function issue(n: number, title: string, labels: string[]): RawIssue {
  return {
    number: n,
    title,
    html_url: `https://github.com/k-electron/k-factory/issues/${n}`,
    state: "open",
    state_reason: null,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-02T00:00:00Z",
    closed_at: null,
    body: "",
    milestone: null,
    labels,
  };
}

/** Writes a small roadmap as `pnpm roadmap generate` would, checked `minutesAgo` before now. */
function writeData(minutesAgo: number) {
  const now = Date.now() - minutesAgo * 60_000;
  const inputs: Inputs = {
    issues: [
      issue(10, "Serve the dashboard from the Mac", [
        "type:ticket",
        "track:infra",
        "wave:1",
      ]),
      issue(11, "Refresh it by itself", ["type:ticket", "track:infra", "wave:1"]),
      issue(12, "Fix a flaky test", ["type:flake", "track:flakes", "wave:1"]),
    ],
    prs: [],
    subs: new Map(),
    blocks: new Map(),
    ci: { main: "green", mainSha: "abc1234" },
    source: "rest",
    order: [10, 11, 12],
    builders: [],
    history: new Map(),
  };
  writeRoadmap(dir, assemble(inputs, now), now);
  writeFileSync(join(dir, "builders.json"), JSON.stringify({ builders: [] }));
}

test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "kf-roadmap-page-"));
  server = roadmapServer(dir);
  base = `http://127.0.0.1:${(await listenLoopback(server, 0)).port}`;
});
test.afterEach(async () => {
  await new Promise((done) => server.close(done));
  rmSync(dir, { recursive: true, force: true });
});

test("the dashboard opens on Roadmap, with the cloud page's views, and loads nothing from elsewhere", async ({
  page,
}) => {
  writeData(1);
  const elsewhere: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(base)) elsewhere.push(request.url());
  });
  await page.goto(`${base}/`);
  const views = page.getByRole("navigation", { name: "Views" }).getByRole("link");
  await expect(views).toHaveText([
    /^Roadmap/,
    /^Builders/,
    "Handoff",
    "Summary",
    "Workstreams",
    "Plans",
    /^PRs/,
  ]);
  await expect(views.first()).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("link", { name: /#10\s*Serve the dashboard from the Mac/ }),
  ).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Not checked" })).toHaveCount(
    0,
  );
  expect(elsewhere).toEqual([]);
});

test("when nothing has checked GitHub for more than 10 minutes, the page says so at the top", async ({
  page,
}) => {
  writeData(15);
  await page.goto(`${base}/`);
  await expect(page.getByText("Not checked for 15 minutes.")).toBeVisible();
});

test("before the first refresh, the page says how to make the data", async ({ page }) => {
  await page.goto(`${base}/`);
  await expect(
    page.getByText(/No roadmap data yet\. Run pnpm roadmap tick/),
  ).toBeVisible();
});
