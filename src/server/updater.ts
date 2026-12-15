/**
 * Starts an update run now, the same one the hourly LaunchAgent runs (ticket 390). The server
 * never runs the update itself: the update restarts the server, and a child of the server would
 * go with it. launchd runs it beside the server, as its own job.
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";

/** The hourly update's LaunchAgent, which `k-factory install` loads. */
export const UPDATE_LABEL = "com.k-factory.update";

export interface Updater {
  /** Asks for a run now; resolves once asked, long before the run ends. Throws with why not. */
  start(): Promise<void>;
}

const run = promisify(execFile);

/**
 * launchd's update. `kickstart` without `-k` leaves a run already under way as it is
 * (`launchctl(1)`), and the update's own lock stops a second one.
 */
export function launchdUpdater(uid = process.getuid?.() ?? 501): Updater {
  return {
    async start() {
      try {
        await run("/bin/launchctl", ["kickstart", `gui/${uid}/${UPDATE_LABEL}`]);
      } catch (error) {
        const said = (error as { stderr?: string }).stderr?.trim();
        throw new Error(said || (error as Error).message);
      }
    },
  };
}
