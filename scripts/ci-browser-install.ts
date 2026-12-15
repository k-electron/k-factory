// CI's e2e and iphone jobs only (ticket 602): installs Playwright's browsers and their system
// libraries in two tries, each cut at a time limit. An install takes about 30 s; a slow Ubuntu
// mirror once took a shard past its 15 minutes, so it was cancelled before any test ran and read
// as a failed test run. A try that runs past its limit or fails is tried once more, which may
// reach another of the runner's mirrors; two that fail say plainly it was the download. It is
// Node, not a shell script over `timeout`, because the Owner's Mac runs the unit tests at install
// and each update, and a Mac has no `timeout`.
//
//   node scripts/ci-browser-install.ts <seconds per try> <install command…>
import { spawn, spawnSync } from "node:child_process";

const [seconds, command, ...args] = process.argv.slice(2);
const limit = Number(seconds);
if (command === undefined || !(limit > 0)) {
  console.error(
    "usage: node scripts/ci-browser-install.ts <seconds per try> <install command…>",
  );
  process.exit(2);
}
const program: string = command;

/**
 * Stops a late try's apt-get (ticket 670). Playwright runs it as root under sudo, so the stop of
 * the try's group can't reach it, and it would keep dpkg's lock through the next try. Only apt-get
 * is stopped: a dpkg it started finishes its batch. Where sudo needs a password, it does nothing.
 */
function stopApt() {
  spawnSync("sudo", ["-n", "pkill", "-KILL", "-x", "apt-get"], { stdio: "ignore" });
}

/**
 * Runs the install once, in a process group of its own so that a stop at the limit reaches what
 * it started too. Resolves to its exit code, or "late" when the limit stopped it.
 */
function tryOnce(): Promise<number | "late"> {
  return new Promise((done) => {
    const child = spawn(program, args, { stdio: "inherit", detached: true });
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      if (child.pid !== undefined) process.kill(-child.pid, "SIGKILL");
    }, limit * 1000);
    child.on("error", () => {
      clearTimeout(timer);
      done(127);
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      done(late ? "late" : (code ?? 1));
    });
  });
}

for (const attempt of [1, 2]) {
  const status = await tryOnce();
  if (status === 0) process.exit(0);
  if (status === "late") stopApt();
  console.log(
    status === "late"
      ? `ci-browser-install: try ${attempt} ran past ${limit} s`
      : `ci-browser-install: try ${attempt} failed with exit ${status}`,
  );
}
console.log(
  `::error::The browsers and their libraries didn't install in two tries of ${limit} s. This is the runner's download (ticket 602), not a test: re-run the job.`,
);
process.exit(1);
