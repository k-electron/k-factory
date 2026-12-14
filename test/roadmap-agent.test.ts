/**
 * Ticket 578: on the Owner's Mac the dashboard runs by itself, as the app does: two LaunchAgents,
 * one refreshing every minute and one serving the page, both back after a reboot, and its data
 * outside the repo's tracked files.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { SERVER_LABEL, UPDATE_LABEL } from "../scripts/install-lib.ts";
import {
  dashboardAgents,
  macPlaces,
  REFRESH_EVERY_S,
  REFRESH_LABEL,
  SERVE_LABEL,
} from "../scripts/roadmap/agent.ts";
import { dataDir, REPO_ROOT } from "../scripts/roadmap/files.ts";

const HOME = "/Users/owner";
const agents = dashboardAgents({
  repo: "/Users/owner/code/k-factory",
  node: "/Users/owner/code/k-factory/.runtime/bin/node",
  home: HOME,
  path: "/usr/bin:/bin",
});

describe("the dashboard's LaunchAgents", () => {
  test("its own labels, apart from the app's", () => {
    expect(agents.map((a) => a.label)).toEqual([REFRESH_LABEL, SERVE_LABEL]);
    expect([REFRESH_LABEL, SERVE_LABEL]).not.toContain(SERVER_LABEL);
    expect([REFRESH_LABEL, SERVE_LABEL]).not.toContain(UPDATE_LABEL);
    for (const a of agents)
      expect(a.path).toBe(`${HOME}/Library/LaunchAgents/${a.label}.plist`);
  });

  test("the refresh runs the repo's tick every minute, so a merge shows within a few", () => {
    const [refresh] = agents;
    expect(REFRESH_EVERY_S).toBeLessThanOrEqual(120);
    expect(refresh?.plist).toContain(`<integer>${REFRESH_EVERY_S}</integer>`);
    expect(refresh?.plist).toContain(
      "<string>/Users/owner/code/k-factory/scripts/roadmap/cli.ts</string>\n    <string>tick</string>",
    );
  });

  test("the page is served always: at login, and again after a crash", () => {
    const serve = agents[1]?.plist ?? "";
    expect(serve).toContain("<string>serve</string>");
    expect(serve).toContain("<key>KeepAlive</key>\n  <true/>");
    expect(serve).toContain("<key>RunAtLoad</key>\n  <true/>");
  });

  test("the data and the log live in the Mac's own places, not the repo", () => {
    const places = macPlaces(HOME);
    expect(places.dataDir).toBe(`${HOME}/Library/Application Support/k-factory/roadmap`);
    expect(places.logPath).toBe(`${HOME}/Library/Logs/k-factory/roadmap.log`);
    for (const a of agents) {
      expect(a.plist).toContain(
        `<key>KF_ROADMAP_DIR</key>\n    <string>${places.dataDir}</string>`,
      );
      expect(a.plist).toContain(`<string>${places.logPath}</string>`);
      expect(a.plist).toContain("<key>PATH</key>\n    <string>/usr/bin:/bin</string>");
    }
  });
});

describe("where the data goes", () => {
  test("KF_ROADMAP_DIR, else the folder install was given, else this clone's .data/roadmap", () => {
    const home = mkdtempSync(join(tmpdir(), "kf-home-"));
    try {
      expect(dataDir({}, home)).toBe(join(REPO_ROOT, ".data", "roadmap"));
      writeFileSync(
        join(home, ".kf-box"),
        JSON.stringify({ box: "box-2", dir: "/srv/shared/data" }),
      );
      expect(dataDir({}, home)).toBe("/srv/shared/data");
      expect(dataDir({ KF_ROADMAP_DIR: "/elsewhere" }, home)).toBe("/elsewhere");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});

describe("the build box's watcher", () => {
  test.skipIf(process.platform !== "linux")(
    "a pid file naming some other process isn't the watcher, so uninstall leaves that process alone",
    async () => {
      const temp = mkdtempSync(join(tmpdir(), "kf-watch-"));
      const before = process.env.TMPDIR;
      process.env.TMPDIR = temp;
      try {
        const { watcherRunning } = await import("../scripts/roadmap/agent.ts");
        // This test's own process is alive, but it isn't `roadmap watch`.
        writeFileSync(join(temp, "kf-roadmap-watch.pid"), String(process.pid));
        expect(watcherRunning()).toBe(false);
      } finally {
        if (before === undefined) delete process.env.TMPDIR;
        else process.env.TMPDIR = before;
        rmSync(temp, { recursive: true, force: true });
      }
    },
  );
});
