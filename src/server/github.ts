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
 * A read of the Issues labelled `idea` in a repo: all of them, `unchanged` when GitHub says
 * nothing changed since the last full read of that folder, or why they couldn't be read.
 */
export type IdeaIssues =
  | { issues: GitHubIssue[] }
  | { unchanged: true }
  | { error: string };

/** What `gh api --include` printed: the HTTP status, the headers and the body. */
interface GhResponse {
  status: number;
  headers: Map<string, string>;
  body: string;
}

/** The label that marks an Issue as an Idea's, made in a repo the first time it's needed. */
const IDEA_LABEL = {
  name: "idea",
  color: "1d76db",
  description: "An Idea on the k-factory board",
};
const PAGE = 100;

export class GitHub {
  private readonly ghProgram: string;
  /** The ETag of the last full read's first page, by folder. */
  private readonly etags = new Map<string, string>();
  /** Folders whose repo already has the `idea` label. */
  private readonly labelled = new Set<string>();

  constructor(ghProgram: string) {
    this.ghProgram = ghProgram;
  }

  /**
   * Opens an Idea's Issue in the repo of `folder`, titled `title` with `body` and labelled
   * `idea`, making the label first if the repo hasn't got it.
   */
  async openIdeaIssue(
    folder: string,
    title: string,
    body: string,
  ): Promise<IssueOutcome> {
    const unlabelled = await this.ensureIdeaLabel(folder);
    if (unlabelled) return unlabelled;
    const response = await this.api(
      folder,
      "open the Issue",
      "repos/{owner}/{repo}/issues",
      [
        "-X",
        "POST",
        "-f",
        `title=${title}`,
        "-f",
        `body=${body}`,
        "-f",
        `labels[]=${IDEA_LABEL.name}`,
      ],
    );
    if ("error" in response) return response;
    const number = (JSON.parse(response.body) as { number?: number }).number;
    return number
      ? { issue: `#${number}` }
      : { error: "GitHub sent back no Issue number" };
  }

  /** Makes the `idea` label in `folder`'s repo once; one already there (422) is kept as it is. */
  private async ensureIdeaLabel(folder: string): Promise<{ error: string } | undefined> {
    if (this.labelled.has(folder)) return undefined;
    const response = await this.api(
      folder,
      "open the Issue", // the label is part of opening it, as the Owner sees it
      "repos/{owner}/{repo}/labels",
      [
        "-X",
        "POST",
        "-f",
        `name=${IDEA_LABEL.name}`,
        "-f",
        `color=${IDEA_LABEL.color}`,
        "-f",
        `description=${IDEA_LABEL.description}`,
      ],
      [422],
    );
    if ("error" in response) return response;
    this.labelled.add(folder);
    return undefined;
  }

  /**
   * Reads every Issue labelled `idea` in `folder`'s repo, open or closed. They come most recently
   * updated first, so an edit, a label change or a new Issue shows on the first page, and that
   * page's ETag tells whether anything changed: GitHub answers an unchanged repo with 304, which
   * costs no rate limit. The ETag is kept only once every page has been read.
   */
  async readIdeaIssues(folder: string): Promise<IdeaIssues> {
    const issues: GitHubIssue[] = [];
    let etag: string | undefined;
    for (let page = 1; ; page++) {
      const known = page === 1 ? this.etags.get(folder) : undefined;
      const response = await this.api(
        folder,
        "read the Issues",
        `repos/{owner}/{repo}/issues?labels=${IDEA_LABEL.name}&state=all&sort=updated&direction=desc&per_page=${PAGE}&page=${page}`,
        known ? ["-H", `If-None-Match: ${known}`] : [],
        [304],
      );
      if ("error" in response) {
        this.etags.delete(folder);
        return response;
      }
      if (response.status === 304) return { unchanged: true };
      if (page === 1) etag = response.headers.get("etag");
      const read = JSON.parse(response.body) as RestIssue[];
      issues.push(...read.filter((issue) => !issue.pull_request).map(fromRest));
      if (read.length < PAGE) break;
    }
    if (etag) this.etags.set(folder, etag);
    else this.etags.delete(folder);
    return { issues };
  }

  /**
   * Runs `gh api <path> --include` in `folder`; `doing` names the work for an error, as in "gh
   * took longer than a minute to read the Issues". gh exits non-zero for any status above 299,
   * so a status the caller expects, in `accept`, comes back from what gh printed.
   */
  private async api(
    folder: string,
    doing: string,
    path: string,
    options: string[],
    accept: number[] = [],
  ): Promise<GhResponse | { error: string }> {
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
      if (error.killed) return { error: `gh took longer than a minute to ${doing}` };
      const response = parseIncluded(error.stdout ?? "");
      if (response && accept.includes(response.status)) return response;
      // Never the error's message: it repeats the command, notes and all.
      const line = (error.stderr ?? "").split("\n").find((l) => l.trim() !== "");
      return { error: line?.trim() ?? `gh couldn't ${doing} and gave no reason` };
    }
    return parseIncluded(stdout) ?? { error: "gh printed no answer from GitHub" };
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
function parseIncluded(printed: string): GhResponse | undefined {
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
