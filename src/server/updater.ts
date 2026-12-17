/**
 * Starts an update run now, the same one the hourly update runs (ticket 390). The server never
 * runs the update itself: the update restarts the server, and a child of the server would go
 * with it. The Host's service manager runs it beside the server, as its own job: launchd on a
 * Mac, systemd's user manager on Linux (ADR 0067).
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";

/** The hourly update's LaunchAgent, which `k-factory install` loads on a Mac. */
export const UPDATE_LABEL = "com.k-factory.update";
/** The update's systemd user unit, which `k-factory install` writes on Linux. */
export const UPDATE_UNIT = "k-factory-update.service";

export interface Updater {
  /** Asks for a run now; resolves once asked, long before the run ends. Throws with why not. */
  start(): Promise<void>;
}

const run = promisify(execFile);

function asking(command: string, args: string[]): Updater {
  return {
    async start() {
      try {
        await run(command, args);
      } catch (error) {
        const said = (error as { stderr?: string }).stderr?.trim();
        throw new Error(said || (error as Error).message);
      }
    },
  };
}

/**
 * launchd's update. `kickstart` without `-k` leaves a run already under way as it is
 * (`launchctl(1)`), and the update's own lock stops a second one.
 */
export function launchdUpdater(uid = process.getuid?.() ?? 501): Updater {
  return asking("/bin/launchctl", ["kickstart", `gui/${uid}/${UPDATE_LABEL}`]);
}

/**
 * systemd's update. `--no-block` answers once the run is queued, not when it ends; starting a
 * run already under way leaves it as it is.
 */
export function systemdUpdater(): Updater {
  return asking("systemctl", ["--user", "start", "--no-block", UPDATE_UNIT]);
}

/** The Host's own update: launchd's on a Mac, systemd's anywhere else. */
export function hostUpdater(platform: NodeJS.Platform = process.platform): Updater {
  return platform === "darwin" ? launchdUpdater() : systemdUpdater();
}
