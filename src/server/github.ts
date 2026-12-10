/**
 * k-factory's one way to GitHub (#85): every Issue it opens or reads goes through `gh api`, run
 * in the Workspace's folder so that the folder's GitHub remote decides the repo (ADR-0005).
 * Tests point it at a stand-in that is a small, stateful GitHub.
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

/** An Issue reference such as `#12`, or why none was opened. */
export type IssueOutcome = { issue: string } | { error: string };

export const NO_GH = "gh, the GitHub CLI, isn't installed on the Host";

/** An Issue as k-factory reads it back from GitHub. */
export interface GitHubIssue {
  number: number;
  title: string;
  body: string;
  state: "open" | "closed";
  /** Why it was closed, such as "completed" or "not_planned"; null while open. */
  stateReason: string | null;
  labels: string[];
}

/**
 * A read of a repo's `idea` Issues: all of them, `unchanged` when GitHub says nothing changed
 * since the last read of that folder, or why it couldn't be read.
 */
export type IdeaSnapshot =
  | { issues: GitHubIssue[] }
  | { unchanged: true }
  | { error: string };

/** What `gh api --include` printed: the HTTP status, the headers and the body. */
interface Answer {
  status: number;
  headers: Map<string, string>;
  body: string;
}

const LABEL_IDEA = "idea";
const PAGE = 100;

export class GitHub {
  private readonly ghProgram: string;
  /** The ETag of the last snapshot's first page, by folder. */
  private readonly etags = new Map<string, string>();

  constructor(ghProgram: string) {
    this.ghProgram = ghProgram;
  }

  /** Opens an Issue in the repo of `folder`, titled `title` with `body`. */
  async openIssue(folder: string, title: string, body: string): Promise<IssueOutcome> {
    const answer = await this.api(folder, "repos/{owner}/{repo}/issues", [
      "-X",
      "POST",
      "-f",
      `title=${title}`,
      "-f",
      `body=${body}`,
    ]);
    if ("error" in answer)
      return { error: answer.error.replace("{verb}", "open the Issue") };
    const number = (JSON.parse(answer.body) as { number?: number }).number;
    return number
      ? { issue: `#${number}` }
      : { error: "GitHub sent back no Issue number" };
  }

  /**
   * Reads every `idea` Issue of `folder`'s repo, open or closed. They come most recently updated
   * first, so any change shows on the first page, and that page's ETag tells whether anything
   * changed: GitHub answers an unchanged repo with 304, which costs no rate limit.
   */
  async readIdeas(folder: string): Promise<IdeaSnapshot> {
    const issues: GitHubIssue[] = [];
    for (let page = 1; ; page++) {
      const etag = page === 1 ? this.etags.get(folder) : undefined;
      const answer = await this.api(
        folder,
        `repos/{owner}/{repo}/issues?labels=${LABEL_IDEA}&state=all&sort=updated&direction=desc&per_page=${PAGE}&page=${page}`,
        etag ? ["-H", `If-None-Match: ${etag}`] : [],
      );
      if ("error" in answer)
        return { error: answer.error.replace("{verb}", "read the Issues") };
      if (answer.status === 304) return { unchanged: true };
      if (page === 1) {
        const fresh = answer.headers.get("etag");
        if (fresh) this.etags.set(folder, fresh);
        else this.etags.delete(folder);
      }
      const read = JSON.parse(answer.body) as RestIssue[];
      issues.push(...read.filter((issue) => !issue.pull_request).map(fromRest));
      if (read.length < PAGE) return { issues };
    }
  }

  /**
   * Runs `gh api <path> --include` in `folder`. gh exits non-zero for any status above 299, 304
   * included, so the status comes from what it printed, not from how it ended. An error's words
   * hold `{verb}` for the caller to fill.
   */
  private async api(
    folder: string,
    path: string,
    options: string[],
  ): Promise<Answer | { error: string }> {
    let stdout: string;
    try {
      ({ stdout } = await run(this.ghProgram, ["api", path, "--include", ...options], {
        cwd: folder,
        timeout: 60_000,
      }));
    } catch (caught) {
      const error = caught as NodeJS.ErrnoException & {
        stdout?: string;
        stderr?: string;
        killed?: boolean;
      };
      if (error.code === "ENOENT") return { error: NO_GH };
      if (error.killed) return { error: "gh took longer than a minute to {verb}" };
      const answer = parse(error.stdout ?? "");
      if (answer?.status === 304) return answer;
      // Never the error's message: it repeats the command, notes and all.
      const line = (error.stderr ?? "").split("\n").find((l) => l.trim() !== "");
      return { error: line?.trim() ?? "gh couldn't {verb} and gave no reason" };
    }
    return parse(stdout) ?? { error: "gh printed no answer from GitHub" };
  }
}

/** An Issue as GitHub's REST API sends it, with only the fields k-factory reads. */
interface RestIssue {
  number: number;
  title: string;
  body: string | null;
  state: "open" | "closed";
  state_reason: string | null;
  labels: Array<{ name: string } | string>;
  pull_request?: unknown;
}

function fromRest(issue: RestIssue): GitHubIssue {
  return {
    number: issue.number,
    title: issue.title,
    body: issue.body ?? "",
    state: issue.state,
    stateReason: issue.state_reason,
    labels: issue.labels.map((label) => (typeof label === "string" ? label : label.name)),
  };
}

/** Splits what `gh api --include` printed into its status, headers and body. */
function parse(printed: string): Answer | undefined {
  const status = /^HTTP\/[\d.]+ (\d{3})/.exec(printed);
  if (!status) return undefined;
  const gap = printed.search(/\r?\n\r?\n/);
  const head = gap === -1 ? printed : printed.slice(0, gap);
  const body = gap === -1 ? "" : printed.slice(gap).replace(/^\r?\n\r?\n/, "");
  const headers = new Map<string, string>();
  for (const line of head.split(/\r?\n/).slice(1)) {
    const at = line.indexOf(":");
    if (at > 0)
      headers.set(line.slice(0, at).trim().toLowerCase(), line.slice(at + 1).trim());
  }
  return { status: Number(status[1]), headers, body };
}
