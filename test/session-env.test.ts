/**
 * Ticket 527: what Claude runs in a Session's project carries nothing of the Host's own: no
 * `K_FACTORY_*` setting (the Host's port, data folder and login), and no `TMUX` or `TMUX_PANE`
 * pointing a bare `tmux` at the Host's socket. Claude Code and k-factory's hooks still reach
 * the Session's pane. Real tmux and the stand-in Claude Code, whose `/bash` runs a command as
 * Claude Code's Bash tool does.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { envHook } from "../src/server/claude-launch.ts";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

let h: Harness;
const planted = ["K_FACTORY_INSTANCE", "K_FACTORY_PORT"] as const;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  for (const name of planted) delete process.env[name];
  await h.close();
});

/** Opens a Grill Session and waits until its Claude Code has reported it is ready. */
async function openSession(): Promise<string> {
  const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
    .body;
  const idea = (
    await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title: "T" })
  ).body;
  const grill = (await h.state()).stages[0];
  const { sessionId } = (
    await h.api<{ sessionId: string }>("POST", `/api/ideas/${idea.id}/moves`, {
      to: grill?.id,
    })
  ).body;
  await eventually(async () => expect(await h.screen(sessionId)).toContain("/grill"));
  return sessionId;
}

/** The environment a command Claude runs in the Session sees, by name. */
async function commandEnv(sessionId: string): Promise<Map<string, string>> {
  const out = join(h.root, "command-env");
  // The stand-in shows the line before it runs the command, so the file is written whole and
  // then moved into place: once it is there, it is all there (a slow macOS runner read it first).
  await h.send(sessionId, `/bash env > ${out}.part && mv ${out}.part ${out}`);
  await eventually(async () => expect(existsSync(out)).toBe(true));
  const lines = readFileSync(out, "utf8").split("\n");
  return new Map(
    lines
      .filter((line) => line.includes("="))
      .map((line) => {
        const at = line.indexOf("=");
        return [line.slice(0, at), line.slice(at + 1)] as const;
      }),
  );
}

const hostOwn = (env: Map<string, string>) =>
  [...env.keys()].filter(
    (name) =>
      name.startsWith("K_FACTORY_") ||
      ["TMUX", "TMUX_PANE", "KF_READY_CHANNEL"].includes(name),
  );

test("a command Claude runs gets nothing of the Host's, though the Host's server has K_FACTORY_ settings", async () => {
  process.env.K_FACTORY_INSTANCE = "installed";
  process.env.K_FACTORY_PORT = "7780";
  const env = await commandEnv(await openSession());
  expect(hostOwn(env)).toEqual([]);
  // It ran as Claude Code's Bash tool runs a command.
  expect(env.get("CLAUDECODE")).toBe("1");
});

test("a tmux server k-factory starts holds no K_FACTORY_ setting", async () => {
  process.env.K_FACTORY_INSTANCE = "installed";
  process.env.K_FACTORY_PORT = "7780";
  await openSession();
  const global = execFileSync("tmux", ["-L", h.tmux.socket, "show-environment", "-g"], {
    encoding: "utf8",
  });
  expect(global).not.toMatch(/^K_FACTORY_/m);
});

test("a tmux server an older Host started, with its K_FACTORY_ settings, hands none to the command", async () => {
  // As a Host before this change left it: the server keeps the starting client's environment.
  execFileSync(
    "tmux",
    ["-L", h.tmux.socket, "new-session", "-d", "-s", "older", "sleep 600"],
    {
      env: { ...process.env, K_FACTORY_INSTANCE: "installed", K_FACTORY_PORT: "7780" },
    },
  );
  const env = await commandEnv(await openSession());
  expect(hostOwn(env)).toEqual([]);
});

test("a command Claude runs finds nothing of k-factory's own checkout on its PATH (ticket 618)", async () => {
  const checkout = resolve(".");
  const env = await commandEnv(await openSession());
  const path = (env.get("PATH") ?? "").split(":");
  expect(
    path.filter((dir) => dir === checkout || dir.startsWith(`${checkout}/`)),
  ).toEqual([]);
  // The rest of the PATH is kept, so the system's own programs are still found.
  expect(path).toContain("/usr/bin");
});

test("a checkout under a folder with a space or a quote in its name is left out whole (ticket 618)", () => {
  // The installed Host's checkout is under "Application Support".
  const checkout = join(h.root, "Application Support", "it's k-factory");
  const file = join(h.root, "claude-env");
  writeFileSync(file, "");
  const path = [
    join(checkout, ".runtime", "bin"),
    "/usr/bin",
    `${checkout}-other/bin`,
    join(checkout, "node_modules", ".bin"),
    "/bin",
  ].join(":");
  execFileSync("/bin/sh", ["-c", envHook(checkout)], {
    env: { PATH: path, CLAUDE_ENV_FILE: file },
  });
  const after = execFileSync("/bin/sh", ["-c", `. "${file}"; printf '%s' "$PATH"`], {
    encoding: "utf8",
  });
  expect(after.split(":")).toEqual(["/usr/bin", `${checkout}-other/bin`, "/bin"]);
});
