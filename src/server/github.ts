/**
 * k-factory's one way to GitHub (#85): every Issue it opens or reads goes through `gh api`, run
 * in the Workspace's folder so that the folder's GitHub remote decides the repo (ADR-0005).
 * Tests point it at a stand-in that is a small, stateful GitHub.
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { IssueSummary, PullChecks, PullRequest, Ticket } from "../shared/api.ts";
import { issuesPage } from "../shared/issue-link.ts";
import { type Label, STAGE_PREFIX } from "./stage-label.ts";
import { subIssueKind } from "./wayfinder.ts";

const run = promisify(execFile);

/** An Issue reference such as `#12`, or why none was opened. */
export type IssueOutcome = { issue: string } | { error: string };

/** An Issue just opened, or why none was; a child's says if it couldn't go under its parent. */
export type OpenedIssue = { issue: string; linkError?: string } | { error: string };

/** How a decision's Issue opens (#91): with its `wayfinder:` label, under its parent's Issue. */
export interface SubIssuePlacement {
  label: Label;
  /** The parent's Issue number, if the parent still has one. */
  parent?: number;
}

/** An Idea's Issue: its number in the repo of the Workspace's folder. */
export interface IssueRef {
  folder: string;
  number: number;
}

/** What a write to an Issue came to: nothing when it was written, or why not. */
export type WriteOutcome = { error: string } | undefined;

const NO_GH = "gh, the GitHub CLI, isn't installed on the Host";

/** An Issue as k-factory reads it back from GitHub. */
export interface GitHubIssue {
  number: number;
  title: string;
  body: string;
  state: "open" | "closed";
  /** Why it was closed, such as "completed" or "not_planned"; null while open. */
  stateReason: string | null;
  labels: string[];
  /** How its author is related to the repo, as GitHub's `author_association` says (#880). */
  authorAssociation: string;
  /** The Idea this Issue was opened for, from the hidden marker in its body (#787). */
  ideaId?: string;
}

/**
 * A read of the Issues labelled `idea` in a repo: all of them, `unchanged` when GitHub says
 * nothing changed since the last full read of that folder, or why they couldn't be read.
 */
type IdeaIssues =
  | {
      issues: GitHubIssue[];
      /** Where the repo's Issues are on GitHub, from the first one read; absent with none. */
      issuesUrl?: string;
    }
  | { unchanged: true }
  | GhError;

/** Why gh couldn't do something; `noRepo` when the folder has no GitHub repo to do it in. */
interface GhError {
  error: string;
  noRepo?: true;
}

/** What gh prints when the folder has no GitHub repo: no remote, or none on GitHub, or no git. */
const NO_REPO = /no git remotes found|none of the git remotes|not a git repository/i;

/** What `gh api --include` printed: the HTTP status, the headers and the body. */
interface GhResponse {
  status: number;
  headers: Map<string, string>;
  body: string;
}

/** The label that marks an Issue as an Idea's. */
export const IDEA_LABEL: Label = {
  name: "idea",
  color: "1d76db",
  description: "An Idea in k-factory",
};
const PAGE = 100;

/** Where an Idea is, as its Issue shows it: its Stage's label (none in the Idea queue), and open or Done. */
export interface IssuePlace {
  stage: Label | null;
  done: boolean;
  /** Closes it as not planned rather than completed, as for a deleted Idea. */
  notPlanned?: boolean;
}

/** An Issue's number, from a reference such as `#12`; undefined for anything else. */
export function issueNumber(reference: string): number | undefined {
  const match = /^#(\d+)$/.exec(reference.trim());
  return match ? Number(match[1]) : undefined;
}

/**
 * A child Idea's Issue as read among its parent's sub-issues (#91): the Flow its wayfinder
 * label asks for, if any, and the open issues blocking it.
 */
interface ChildIssue extends GitHubIssue {
  flow: string | null;
  waitingOn: IssueSummary[];
}

/** An Issue's sub-issues, split into its Tickets and its child Ideas (#90, #91). */
export interface SubIssueRead {
  tickets: Ticket[];
  children: ChildIssue[];
}

/** The sub-issues of an Idea's Issue as read from GitHub, or why they couldn't be. */
type SubIssues = SubIssueRead | GhError;

/** The pull request that closes an Issue, null when none does, or why it couldn't be read. */
type LinkedPull = { pull: PullRequest | null } | GhError;

export class GitHub {
  private readonly ghProgram: string;
  /** The last answer to each GET that is read again with its ETag, by folder and path. */
  private readonly answers = new Map<string, { etag: string; body: string }>();
  /** Labels each folder's repo already has, by folder. */
  private readonly labelled = new Map<string, Set<string>>();

  constructor(ghProgram: string) {
    this.ghProgram = ghProgram;
  }

  /**
   * Opens an Idea's Issue in the repo of `folder`, titled `title` with `body` and labelled
   * `idea`, making the label first if the repo hasn't got it. A label that can't be made doesn't
   * stop the Issue: it opens all the same. A decision's Issue (#91) also gets its `wayfinder:`
   * label and goes under its parent's Issue as a sub-issue; if it can't, the Issue stays open
   * and `linkError` says why.
   */
  async openIdeaIssue(
    folder: string,
    title: string,
    body: string,
    decision?: SubIssuePlacement,
  ): Promise<OpenedIssue> {
    const labels = decision ? [IDEA_LABEL, decision.label] : [IDEA_LABEL];
    for (const label of labels) await this.ensureLabel(folder, label);
    const response = await this.api(
      folder,
      "open the Issue",
      "repos/{owner}/{repo}/issues",
      [
        "-X",
        "POST",
        ...fields({ title, body }),
        ...labels.flatMap((label) => fields({ "labels[]": label.name })),
      ],
    );
    if ("error" in response) return response;
    const opened = JSON.parse(response.body) as { number?: number; id?: number };
    if (!opened.number) return { error: "GitHub sent back no Issue number" };
    const issue = `#${opened.number}`;
    if (decision?.parent === undefined) return { issue };
    const under = opened.id
      ? await this.putUnder(folder, decision.parent, opened.number, opened.id)
      : {
          error: `Couldn't put ${issue} under #${decision.parent}: GitHub sent back no id`,
        };
    return under ? { issue, linkError: under.error } : { issue };
  }

  /** Puts Issue #`number` under the Issue `parent` as a sub-issue (#91). */
  async linkSubIssue(parent: IssueRef, number: number): Promise<WriteOutcome> {
    const read = await this.api(
      parent.folder,
      `read #${number}`,
      `repos/{owner}/{repo}/issues/${number}`,
      [],
    );
    if ("error" in read)
      return { error: `Couldn't put #${number} under #${parent.number}: ${read.error}` };
    const { id } = JSON.parse(read.body) as { id?: number };
    return id
      ? this.putUnder(parent.folder, parent.number, number, id)
      : {
          error: `Couldn't put #${number} under #${parent.number}: GitHub sent back no id`,
        };
  }

  /** GitHub takes a sub-issue by its id, which isn't its number. */
  private async putUnder(
    folder: string,
    parent: number,
    number: number,
    id: number,
  ): Promise<WriteOutcome> {
    const put = await this.api(
      folder,
      `put #${number} under #${parent}`,
      `repos/{owner}/{repo}/issues/${parent}/sub_issues`,
      ["-X", "POST", "-F", `sub_issue_id=${id}`],
    );
    return "error" in put
      ? { error: `Couldn't put #${number} under #${parent}: ${put.error}` }
      : undefined;
  }

  /** Sets the Issue's title and body, whichever are given. */
  async editIssueText(
    { folder, number }: IssueRef,
    text: { title?: string; body?: string },
  ): Promise<WriteOutcome> {
    return written(
      await this.api(folder, "edit the Issue", `repos/{owner}/{repo}/issues/${number}`, [
        "-X",
        "PATCH",
        ...fields(text),
      ]),
    );
  }

  /**
   * Shows the Idea's place on the Issue: its one `stage:` label, swapped for any other, and
   * open, or closed as completed when Done. Each label is added or taken off by itself, so a
   * label someone adds meanwhile stays, and the state is written only when it differs.
   */
  async placeIssue(
    { folder, number }: IssueRef,
    place: IssuePlace,
  ): Promise<WriteOutcome> {
    if (place.stage) await this.ensureLabel(folder, place.stage);
    const path = `repos/{owner}/{repo}/issues/${number}`;
    const read = await this.api(folder, "move the Issue", path, []);
    if ("error" in read) return read;
    const issue = fromRest(JSON.parse(read.body) as RestIssue);
    const wanted = place.stage?.name;
    for (const label of issue.labels) {
      if (!label.startsWith(STAGE_PREFIX) || label === wanted) continue;
      const removed = await this.api(
        folder,
        "move the Issue",
        `${path}/labels/${encodeURIComponent(label)}`,
        ["-X", "DELETE"],
        [404],
      );
      if ("error" in removed) return removed;
    }
    if (wanted && !issue.labels.includes(wanted)) {
      const added = await this.api(folder, "move the Issue", `${path}/labels`, [
        "-X",
        "POST",
        ...fields({ "labels[]": wanted }),
      ]);
      if ("error" in added) return added;
    }
    const state = place.done ? "closed" : "open";
    if (issue.state === state) return undefined;
    return written(
      await this.api(folder, "move the Issue", path, [
        "-X",
        "PATCH",
        ...fields(
          place.done
            ? { state, state_reason: place.notPlanned ? "not_planned" : "completed" }
            : { state },
        ),
      ]),
    );
  }

  /**
   * Makes each of `labels` that `folder`'s repo lacks (ticket 531); one it has keeps its colour
   * and description. Each is tried even when one before it couldn't be made; the first failure
   * says why.
   */
  async makeLabels(folder: string, labels: readonly Label[]): Promise<WriteOutcome> {
    let failed: WriteOutcome;
    for (const label of labels) {
      const outcome = await this.ensureLabel(folder, label);
      failed ??= outcome;
    }
    return failed;
  }

  /**
   * Makes `label` in `folder`'s repo once. One already there (422) is kept as it is; one that
   * can't be made is tried again next time, and says why.
   */
  private async ensureLabel(folder: string, label: Label): Promise<WriteOutcome> {
    const made = this.labelled.get(folder) ?? new Set<string>();
    if (made.has(label.name)) return;
    const response = await this.api(
      folder,
      `make the ${label.name} label`,
      "repos/{owner}/{repo}/labels",
      ["-X", "POST", ...fields({ ...label })],
      [422],
    );
    if ("error" in response) return { error: response.error };
    made.add(label.name);
    this.labelled.set(folder, made);
  }

  /** Forgets every answer kept for `folder`, so the next read of it reads every page again. */
  forgetRead(folder: string): void {
    for (const key of this.answers.keys()) {
      if (key.startsWith(`${folder}\n`)) this.answers.delete(key);
    }
  }

  /**
   * Reads every Issue labelled `idea` in `folder`'s repo, open or closed. They come most recently
   * updated first, so an edit, a label change or a new Issue shows on the first page, and that
   * page's ETag tells whether anything changed: GitHub answers an unchanged repo with 304, which
   * costs no rate limit. The ETag is kept only once every page has been read.
   */
  async readIdeaIssues(folder: string): Promise<IdeaIssues> {
    const path = `repos/{owner}/{repo}/issues?labels=${IDEA_LABEL.name}&state=all&sort=updated&direction=desc`;
    const read = await this.readAll(folder, "read the Issues", path, {
      untilUnchanged: true,
    });
    if ("error" in read) {
      // The first page's answer stays only once every page has been read.
      this.answers.delete(`${folder}\n${pagePath(path, 1)}`);
      return read;
    }
    if ("unchanged" in read) return read;
    const issuesUrl = read.items.map((issue) => issuesPage(issue.html_url)).find(Boolean);
    const issues = read.items.filter((issue) => !issue.pull_request).map(fromRest);
    return issuesUrl ? { issues, issuesUrl } : { issues };
  }

  /**
   * Reads the sub-issues of an Idea's Issue, in GitHub's order (#90, #91): its child Ideas'
   * Issues, and its Tickets, the rest. For each open one, the open issues it is blocked by are
   * read from that issue itself, as the sub-issues list doesn't carry them. Each read sends the
   * ETag of its last answer, so an unchanged one costs no rate limit.
   */
  async readSubIssues({ folder, number }: IssueRef): Promise<SubIssues> {
    const listed = await this.readAll(
      folder,
      "read the sub-issues",
      `repos/{owner}/{repo}/issues/${number}/sub_issues`,
    );
    if ("error" in listed) return listed;
    const read: { tickets: Ticket[]; children: ChildIssue[] } = {
      tickets: [],
      children: [],
    };
    for (const issue of listed.items) {
      const done = issue.state === "closed";
      let waitingOn: IssueSummary[] = [];
      if (!done) {
        const blockers = await this.readAll(
          folder,
          "read what blocks a sub-issue",
          `repos/{owner}/{repo}/issues/${issue.number}/dependencies/blocked_by`,
        );
        if ("error" in blockers) return blockers;
        waitingOn = blockers.items
          .filter((blocker) => blocker.state === "open")
          .map(({ number, title }) => ({ number, title }));
      }
      const kind = subIssueKind(issueLabels(issue), IDEA_LABEL.name);
      if (kind.child)
        read.children.push({ ...fromRest(issue), flow: kind.flow, waitingOn });
      else
        read.tickets.push({
          number: issue.number,
          title: issue.title,
          done,
          url: issue.html_url,
          waitingOn,
        });
    }
    return read;
  }

  /**
   * Reads the pull request that closes Issue `number` (ticket 456): of the pull requests its
   * timeline shows mentioning it, those whose body closes it with one of GitHub's keywords
   * ("Closes #41"); an open one before a merged one before one closed unmerged, the latest of
   * each. Its head branch comes from the pull request itself, which must be this repo's. Both
   * reads send the ETag of their last answer, so an unchanged one costs no rate limit.
   */
  async readLinkedPull({ folder, number }: IssueRef): Promise<LinkedPull> {
    const events = await this.readAll<RestTimelineEvent>(
      folder,
      "read the Issue's timeline",
      `repos/{owner}/{repo}/issues/${number}/timeline`,
    );
    if ("error" in events) return events;
    const closing = events.items
      .map((event) => event.source?.issue)
      .filter(
        (source): source is RestIssue & { pull_request: RestPullLink } =>
          source?.pull_request !== undefined && closes(source.body ?? "", number),
      );
    const rank = (source: RestIssue & { pull_request: RestPullLink }) =>
      source.state === "open" ? 2 : source.pull_request.merged_at ? 1 : 0;
    const chosen = closing.reduce<(typeof closing)[number] | undefined>(
      (best, each) => (best === undefined || rank(each) >= rank(best) ? each : best),
      undefined,
    );
    if (!chosen) return { pull: null };
    const read = await this.cachedGet(
      folder,
      "read the pull request",
      `repos/{owner}/{repo}/pulls/${chosen.number}`,
    );
    if ("error" in read) return read;
    const pull = JSON.parse(read.body) as RestPull;
    // A pull request in another repo can mention the Issue; its number here is someone else's.
    if (pull.html_url !== chosen.pull_request.html_url) return { pull: null };
    const checks = await this.readChecks(folder, pull.head.sha);
    if ("error" in checks) return checks;
    const repoUrl = pull.head.repo?.html_url;
    return {
      pull: {
        number: pull.number,
        url: pull.html_url,
        state: pull.state === "open" ? "open" : pull.merged ? "merged" : "closed",
        branch: pull.head.ref,
        branchUrl: repoUrl
          ? `${repoUrl}/tree/${pull.head.ref.split("/").map(encodeURIComponent).join("/")}`
          : pull.html_url,
        checks: checks.rollUp,
      },
    };
  }

  /**
   * The check runs on commit `sha`, rolled up (ticket 657); each page is read with the ETag of
   * its last answer, as the pull request is.
   */
  private async readChecks(
    folder: string,
    sha: string,
  ): Promise<{ rollUp: PullChecks | null } | GhError> {
    const runs: RestCheckRun[] = [];
    for (let page = 1; ; page++) {
      const read = await this.cachedGet(
        folder,
        "read the pull request's checks",
        `repos/{owner}/{repo}/commits/${sha}/check-runs?per_page=${PAGE}&page=${page}`,
      );
      if ("error" in read) return read;
      const list = JSON.parse(read.body) as RestCheckRuns;
      runs.push(...list.check_runs);
      if (list.check_runs.length === 0 || runs.length >= list.total_count) break;
    }
    return { rollUp: rollUpChecks(runs) };
  }

  /** Labels the Issue `idea`, making the label first if the repo hasn't got it (#91). */
  async labelIdea({ folder, number }: IssueRef): Promise<WriteOutcome> {
    await this.ensureLabel(folder, IDEA_LABEL);
    return written(
      await this.api(
        folder,
        "label the Issue",
        `repos/{owner}/{repo}/issues/${number}/labels`,
        ["-X", "POST", ...fields({ "labels[]": IDEA_LABEL.name })],
      ),
    );
  }

  /**
   * Every page of a list, of issues unless said, each read with the ETag of its last answer.
   * With `untilUnchanged`, a first page GitHub answers unchanged ends the read as unchanged.
   */
  private async readAll<Item = RestIssue>(
    folder: string,
    doing: string,
    path: string,
  ): Promise<{ items: Item[] } | GhError>;
  private async readAll<Item = RestIssue>(
    folder: string,
    doing: string,
    path: string,
    options: { untilUnchanged: true },
  ): Promise<{ items: Item[] } | { unchanged: true } | GhError>;
  private async readAll<Item = RestIssue>(
    folder: string,
    doing: string,
    path: string,
    { untilUnchanged = false } = {},
  ): Promise<{ items: Item[] } | { unchanged: true } | GhError> {
    const items: Item[] = [];
    for (let page = 1; ; page++) {
      const read = await this.cachedGet(folder, doing, pagePath(path, page));
      if ("error" in read) return read;
      if (untilUnchanged && page === 1 && read.unchanged) return { unchanged: true };
      const pageItems = JSON.parse(read.body) as Item[];
      items.push(...pageItems);
      if (pageItems.length < PAGE) return { items };
    }
  }

  /** A GET that sends the ETag of its last answer, and on 304 gives that answer again. */
  private async cachedGet(
    folder: string,
    doing: string,
    path: string,
  ): Promise<{ body: string; unchanged: boolean } | GhError> {
    const key = `${folder}\n${path}`;
    const known = this.answers.get(key);
    const response = await this.api(
      folder,
      doing,
      path,
      known ? ["-H", `If-None-Match: ${known.etag}`] : [],
      [304],
    );
    if ("error" in response) return response;
    if (response.status === 304 && known) return { body: known.body, unchanged: true };
    const etag = response.headers.get("etag");
    if (etag) this.answers.set(key, { etag, body: response.body });
    else this.answers.delete(key);
    return { body: response.body, unchanged: false };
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
  ): Promise<GhResponse | GhError> {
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
      if (!line) return { error: `gh couldn't ${doing} and gave no reason` };
      return NO_REPO.test(line)
        ? { error: line.trim(), noRepo: true }
        : { error: line.trim() };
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
  author_association: string;
  html_url: string;
  pull_request?: RestPullLink;
}

/** What an issue that is a pull request carries about it, with only the fields k-factory reads. */
interface RestPullLink {
  html_url: string;
  merged_at: string | null;
}

/** One event of an issue's timeline; a cross-reference names the issue or PR it came from. */
interface RestTimelineEvent {
  event: string;
  source?: { issue?: RestIssue };
}

/** A pull request as GitHub's REST API sends it, with only the fields k-factory reads. */
interface RestPull {
  number: number;
  html_url: string;
  state: "open" | "closed";
  merged: boolean;
  head: { ref: string; sha: string; repo: { html_url: string } | null };
}

/** A page of GitHub's check runs on a commit (ticket 657). */
interface RestCheckRuns {
  total_count: number;
  check_runs: RestCheckRun[];
}

interface RestCheckRun {
  status: string;
  /** Set once the run is completed. */
  conclusion: string | null;
}

/** The conclusions GitHub counts as a check not succeeding; success, neutral and skipped pass. */
const FAILED_CONCLUSIONS: ReadonlySet<string> = new Set([
  "failure",
  "timed_out",
  "cancelled",
  "action_required",
  "startup_failure",
]);

/**
 * Check runs rolled up (ticket 657): failing as soon as one has failed, with how many, so the
 * Owner hears of it while others still run; else running while one hasn't completed; else
 * passing. None at all is null.
 */
function rollUpChecks(runs: readonly RestCheckRun[]): PullChecks | null {
  if (runs.length === 0) return null;
  const failing = runs.filter(
    (each) =>
      each.status === "completed" && FAILED_CONCLUSIONS.has(each.conclusion ?? ""),
  ).length;
  if (failing > 0) return { state: "failing", failing };
  if (runs.some((each) => each.status !== "completed"))
    return { state: "running", failing: 0 };
  return { state: "passing", failing: 0 };
}

/**
 * Whether a pull request's body closes Issue `number` with one of GitHub's closing keywords
 * (close, fix and resolve, in any of their forms), as "Closes #41" or "fixes: #41".
 */
function closes(body: string, number: number): boolean {
  return new RegExp(
    `\\b(close[sd]?|fix(e[sd])?|resolve[sd]?):?\\s+#${number}(?!\\d)`,
    "i",
  ).test(body);
}

function fromRest(issue: RestIssue): GitHubIssue {
  const body = issue.body ?? "";
  const marked = IDEA_MARKER.exec(body);
  return {
    number: issue.number,
    title: issue.title,
    body: marked ? body.slice(0, marked.index) : body,
    state: issue.state,
    stateReason: issue.state_reason,
    labels: issueLabels(issue),
    authorAssociation: issue.author_association,
    ...(marked ? { ideaId: marked[1] } : {}),
  };
}

/** The hidden end of an Issue's body that names the Idea it was opened for (#787). */
const IDEA_MARKER = /\s*<!-- k-factory idea ([\w-]+) -->\s*$/;

/**
 * An Idea's notes as the body of the Issue opened for it: with a marker GitHub doesn't show,
 * which names the Idea, so a sync can link an Issue the store never heard was opened (#787).
 * Reads take it off again, and a later edit of the body may drop it.
 */
export function markedBody(notes: string, ideaId: string): string {
  const marker = `<!-- k-factory idea ${ideaId} -->`;
  return notes === "" ? marker : `${notes}\n\n${marker}`;
}

/** An issue's label names, which GitHub sends as objects or, now and then, as names. */
function issueLabels(issue: RestIssue): string[] {
  return issue.labels.map((label) => (typeof label === "string" ? label : label.name));
}

/** A write's outcome from gh's response: nothing on success, else its error. */
function written(response: GhResponse | { error: string }): WriteOutcome {
  return "error" in response ? response : undefined;
}

/** `-f key=value` for each field given, as `gh api` takes them. */
function fields(given: Record<string, string | undefined>): string[] {
  return Object.entries(given).flatMap(([key, value]) =>
    value === undefined ? [] : ["-f", `${key}=${value}`],
  );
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

/** Page `page` of the list at `path`, `PAGE` items to a page. */
function pagePath(path: string, page: number): string {
  return `${path}${path.includes("?") ? "&" : "?"}per_page=${PAGE}&page=${page}`;
}
