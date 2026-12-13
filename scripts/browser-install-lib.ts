// What `node scripts/browser-install.ts <browser>` does on a CI runner (issue 489, ticket 391):
// install one Playwright browser and the system packages it needs. Playwright's own
// `--with-deps` runs `apt-get update` before installing and gives up when any apt source fails,
// so one third-party source on the runner image answering 403 failed a shard before any test
// ran. Here a failed refresh is a warning: apt keeps the lists it did refresh, Playwright's dry
// run names the packages still missing, and only those are installed. A package Ubuntu can't
// give still fails, at the install, with apt's own words. Pure but for `run`, so it is tested
// with a stand-in.

/** The browsers the CI jobs install: Chromium for the e2e job, WebKit for the iphone job. */
export type Browser = "chromium" | "webkit";

/** A finished command: its exit status and what it printed, both streams. */
export interface Ran {
  status: number;
  output: string;
}

/** Runs a command to the end. */
export type Run = (command: string, args: string[]) => Ran;

/**
 * The packages Playwright's `install-deps --dry-run` says are missing, sorted; none when it says
 * all are installed; null when it said neither (apt couldn't simulate the install).
 */
export function missingPackages(dryRun: string): string[] | null {
  if (dryRun.includes("All system dependencies are installed.")) return [];
  const list = dryRun.split(/Missing system dependencies \(\d+\):\n/)[1];
  if (list === undefined) return null;
  return list
    .split("\n")
    .map((line) => line.match(/^ {2}(\S+)$/)?.[1])
    .filter((name): name is string => name !== undefined)
    .sort();
}

/** Installs `browser` and its missing system packages; throws a sentence on what failed. */
export function installBrowser(
  browser: Browser,
  run: Run,
  warn: (line: string) => void,
): void {
  if (run("sudo", ["apt-get", "update"]).status !== 0)
    warn(
      "apt-get update failed, likely a third-party source on the runner image (issue 489); going on with the lists it did refresh",
    );
  const dryRun = run("pnpm", [
    "exec",
    "playwright",
    "install-deps",
    "--dry-run",
    browser,
  ]);
  const missing = missingPackages(dryRun.output);
  if (missing === null)
    throw new Error(
      `Playwright couldn't say which system packages ${browser} needs: ${dryRun.output.trim()}`,
    );
  if (missing.length > 0) {
    const apt = run("sudo", [
      "apt-get",
      "install",
      "-y",
      "--no-install-recommends",
      ...missing,
    ]);
    if (apt.status !== 0)
      throw new Error(
        `apt-get couldn't install ${browser}'s system packages: ${apt.output.trim()}`,
      );
  }
  // Every test runs headless, which launches Chromium's headless shell, so the full Chrome for
  // Testing isn't downloaded.
  const shell = browser === "chromium" ? ["--only-shell"] : [];
  const download = run("pnpm", ["exec", "playwright", "install", browser, ...shell]);
  if (download.status !== 0)
    throw new Error(`Playwright couldn't install ${browser}: ${download.output.trim()}`);
}
