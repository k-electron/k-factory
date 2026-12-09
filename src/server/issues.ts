/**
 * Opening an Idea's GitHub Issue with the GitHub CLI (ADR-0005). `gh` runs in the Workspace's
 * folder, so the folder's GitHub remote decides the repo. Tests point it at a stand-in.
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

/** An Issue reference such as `#12`, or why none was opened. */
export type IssueOutcome = { issue: string } | { error: string };

export const NO_GH = "gh, the GitHub CLI, isn't installed on the Host";

export class IssueTracker {
  private readonly ghProgram: string;

  constructor(ghProgram: string) {
    this.ghProgram = ghProgram;
  }

  /** Opens an Issue in the repo of `folder`, titled `title` with `body`. */
  async open(folder: string, title: string, body: string): Promise<IssueOutcome> {
    try {
      const { stdout } = await run(
        this.ghProgram,
        ["issue", "create", "--title", title, "--body", body],
        { cwd: folder, timeout: 60_000 },
      );
      const number = /\/issues\/(\d+)\s*$/.exec(stdout.trim())?.[1];
      return number ? { issue: `#${number}` } : { error: "gh printed no Issue link" };
    } catch (caught) {
      const error = caught as NodeJS.ErrnoException & {
        stderr?: string;
        killed?: boolean;
      };
      if (error.code === "ENOENT") return { error: NO_GH };
      if (error.killed)
        return { error: "gh took longer than a minute to open the Issue" };
      // Never the error's message: it repeats the command, notes and all.
      const line = (error.stderr ?? "").split("\n").find((l) => l.trim() !== "");
      return { error: line?.trim() ?? "gh couldn't open the Issue and gave no reason" };
    }
  }
}
