/**
 * The roadmap dashboard's command (ticket 576), a development script, not part of the shipped app:
 *
 *   pnpm roadmap generate   read GitHub with your own `gh` sign-in and write roadmap.json
 *   pnpm roadmap tick       scan this box's worktrees, rebuild builders.json, and regenerate the
 *                           roadmap when its last read of GitHub is older than 2 minutes
 *   pnpm roadmap status     what this box shows on the Builders view
 *   pnpm roadmap serve      serve the page and the data on 127.0.0.1:7785 (pnpm roadmap:serve)
 *   pnpm roadmap publish    publish that on the tailnet with `tailscale serve`, port 8444
 *
 * The data goes to `.data/roadmap` in this clone, or to `KF_ROADMAP_DIR`.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { resolveTailscaleCli } from "../install-lib.ts";
import { readServeConfig } from "../tailscale-serve.ts";
import {
  boxConfig,
  discoverRepos,
  liveCwds,
  rebuild,
  scanBox,
  sessionAt,
} from "./builders.ts";
import { dataDir, load } from "./files.ts";
import { generate } from "./generate.ts";
import type { Box } from "./model.ts";
import {
  listenLoopback,
  publishArgs,
  publishPlan,
  ROADMAP_HTTPS_PORT,
  ROADMAP_PORT,
  roadmapServer,
} from "./serve.ts";
import { ageMinutes } from "./text.ts";

/** Regenerate the roadmap when its last read of GitHub is older than this. */
const STALE_SECONDS = 120;
/** A regeneration's lock older than this was left behind. */
const LOCK_STALE_SECONDS = 330;

async function generateNow(dir: string): Promise<void> {
  const done = await generate({ dir });
  console.log(
    `${done.checkedAt} rest ${done.changed ? "changed" : "same"} ${done.hash}: ${done.issues} issues, ${done.prs} PRs, ${done.agents} agents`,
  );
}

/** Regenerates when stale, one run at a time; says whether it ran. */
async function regenerateIfStale(dir: string): Promise<boolean> {
  const checked = load<{ checkedAt?: string }>(join(dir, "checked.json"), {});
  if (ageMinutes(checked.checkedAt, Date.now()) * 60 < STALE_SECONDS) return false;
  const lock = join(dir, ".regen.lock");
  try {
    mkdirSync(lock, { recursive: false });
  } catch {
    try {
      if ((Date.now() - statSync(lock).mtimeMs) / 1000 < LOCK_STALE_SECONDS) return false;
      rmdirSync(lock);
      mkdirSync(lock);
    } catch {
      return false;
    }
  }
  try {
    await generateNow(dir);
    return true;
  } catch (error) {
    console.error(String(error));
    return true;
  } finally {
    try {
      rmdirSync(lock);
    } catch {
      // already gone
    }
  }
}

async function tick(dir: string): Promise<void> {
  mkdirSync(dir, { recursive: true });
  const { box, repos } = boxConfig();
  scanBox(dir, box, repos.length ? repos : discoverRepos(), {
    now: Date.now(),
    cwds: liveCwds(),
    sessionAt: sessionAt(),
  });
  rebuild(dir, Date.now());
  // New PR and CI data change the stages the scan derives.
  if (await regenerateIfStale(dir)) rebuild(dir, Date.now());
}

function status(dir: string): void {
  const { box } = boxConfig();
  const found = load<{ builders?: Box[] }>(join(dir, "builders.json"), {}).builders?.find(
    (each) => each.box === box,
  );
  const agents = found?.agents ?? [];
  console.log(`${box} shows ${agents.length} agent(s) on the dashboard:`);
  for (const a of agents) {
    console.log(
      `  ${a.agent}: ${a.stage}  #${a.issue ?? "-"}  ${String(a.branch ?? "")}  [${String(a.source)}]`,
    );
  }
}

async function serve(dir: string): Promise<void> {
  const port = Number(process.env.KF_ROADMAP_PORT ?? ROADMAP_PORT);
  const { port: bound } = await listenLoopback(roadmapServer(dir), port);
  console.log(`The roadmap dashboard is on http://127.0.0.1:${bound}/ (data: ${dir}).`);
  console.log(
    "pnpm roadmap publish puts it on your tailnet; pnpm roadmap tick refreshes the data.",
  );
}

function publish(): void {
  const tailscale = resolveTailscaleCli((process.env.PATH ?? "").split(":"));
  if (!tailscale)
    throw new Error(
      "tailscale isn't installed, so the dashboard stays on this Mac only.",
    );
  const plan = publishPlan(readServeConfig(tailscale));
  if (plan === "taken") {
    throw new Error(
      `something else is published on your tailnet's port ${ROADMAP_HTTPS_PORT}; the dashboard leaves it alone (tailscale serve status shows it).`,
    );
  }
  if (plan === "publish") execFileSync(tailscale, publishArgs(), { stdio: "inherit" });
  console.log(
    `The dashboard is on your tailnet at port ${ROADMAP_HTTPS_PORT} of this Mac's tailnet name, over HTTPS.`,
  );
}

const [command] = process.argv.slice(2);
const dir = dataDir();
if (command === "generate") await generateNow(dir);
else if (command === "tick") await tick(dir);
else if (command === "status") status(dir);
else if (command === "serve") await serve(dir);
else if (command === "publish") publish();
else {
  console.error("usage: pnpm roadmap generate | tick | status | serve | publish");
  process.exit(2);
}
