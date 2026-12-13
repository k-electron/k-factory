import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** One launch of the stand-in `claude` (fake-claude.mjs), as it recorded it in its log. */
export interface Launch {
  /** The stand-in's process id, to kill it as a crash would. */
  pid: number;
  args: string[];
  cwd: string;
  /** CLAUDE_CODE_DISABLE_ADVISOR_TOOL as the program saw it; "" when unset. */
  advisorDisabled: string;
  /** CLAUDE_CODE_NO_FLICKER as the program saw it; "" when unset. */
  noFlicker: string;
  input: string;
  /** Each bracketed paste it got, whole. */
  pastes: string[];
  /** The JSON it last gave the status line command; "" before it ran one (ticket 166). */
  statusLineInput: string;
  /** What the status line command printed, every run together. */
  statusLineOutput: string;
}

/**
 * Every launch the stand-in `claude` recorded in `logDir`, oldest first. A launch counts once
 * its `.args` file is there.
 */
export function readLaunches(logDir: string): Launch[] {
  return readdirSync(logDir)
    .filter((file) => file.endsWith(".args"))
    .sort((a, b) => statSync(join(logDir, a)).mtimeMs - statSync(join(logDir, b)).mtimeMs)
    .map((file) => {
      const pid = file.slice(0, -".args".length);
      const read = (suffix: string) => {
        try {
          return readFileSync(join(logDir, pid + suffix), "utf8");
        } catch {
          return "";
        }
      };
      return {
        pid: Number(pid),
        args: read(".args").split("\0").slice(0, -1),
        cwd: read(".cwd").trim(),
        advisorDisabled: read(".advisor"),
        noFlicker: read(".noflicker"),
        input: read(".input"),
        pastes: read(".pastes")
          .split("\n")
          .filter(Boolean)
          .map((line) => JSON.parse(line) as string),
        statusLineInput: read(".statusline-input"),
        statusLineOutput: read(".statusline-output"),
      };
    });
}
