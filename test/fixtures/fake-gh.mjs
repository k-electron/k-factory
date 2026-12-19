#!/usr/bin/env node
// A stand-in for the GitHub CLI that is a small, stateful GitHub (#85). It answers `gh api`
// REST calls for the repo of the folder it runs in, keeping that repo's issues, labels,
// sub-issues, blocked-by links and pull requests (with each issue's timeline of the pull requests
// that mention it, and the check runs on each one's head commit) in `.fake-github.json` there (test/fixtures/fake-repo.ts reads
// and edits it). Each answer's ETag is a hash of its body. Every run is logged, with the status it answered, to $KF_TEST_LOG/gh-calls.jsonl.
//
// Like gh, it fills `{owner}` and `{repo}` from the folder's remote, prints the status line and
// headers before the body with `--include`, sends `If-None-Match` from `-H` and answers 304 when
// the ETag still matches, and exits 1 with `gh: …` on stderr for any status above 299.
//
// Switches, as files in the folder: `no-github` fails as gh does with no GitHub remote;
// `gh-hold` waits while it is there, like a slow network; `gh-silent` fails without a word;
// `gh-fail-page` fails any read of the page number it holds, like a dropped connection;
// `gh-fail-path` fails any call whose path holds its text, like an issue GitHub won't serve
// (text such as `POST issues/41/sub_issues` fails only that method's calls);
// `gh-no-labels` refuses to make labels, like a token that can open issues but not labels;
// `gh-hold-path` holds each call whose path holds its text, until it is gone;
// `gh-hold-reads` holds each read of the Issues list; `gh-hold-answers` holds each change after
// GitHub has it but before gh answers, so a test can order a read between the two.
import { createHash } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

// The repo file and its empty state are also in test/fixtures/fake-repo.ts, which this script
// can't import: change both together.
const REPO_FILE = ".fake-github.json";
const log = process.env.KF_TEST_LOG;
const args = process.argv.slice(2);

// A call is logged when it starts, so a test can see one still held; its status when it ends.
if (log)
  appendFileSync(
    join(log, "gh-calls.jsonl"),
    `${JSON.stringify({ id: process.pid, args, cwd: process.cwd() })}\n`,
  );

function record(status) {
  if (log && status)
    appendFileSync(
      join(log, "gh-statuses.jsonl"),
      `${JSON.stringify({ id: process.pid, status })}\n`,
    );
}

function fail(message, status) {
  record(status);
  if (message) process.stderr.write(`${message}\n`);
  process.exit(1);
}

if (args[0] !== "api") fail(`unknown command ${args.join(" ")}`);
while (existsSync("gh-hold")) await new Promise((done) => setTimeout(done, 50));
if (existsSync("gh-silent")) fail("");
if (existsSync("no-github")) fail("no git remotes found");

// `gh api <path> [-X METHOD] [-f key=value]... [-H "Name: value"]... [--include]`
let method;
let include = false;
const fields = {};
const headers = {};
let path;
for (let i = 1; i < args.length; i++) {
  const arg = args[i];
  if (arg === "-X" || arg === "--method") method = args[++i];
  else if (arg === "-i" || arg === "--include") include = true;
  else if (["-f", "--raw-field", "-F", "--field"].includes(arg)) {
    const pair = args[++i];
    const at = pair.indexOf("=");
    const key = pair.slice(0, at);
    const value = pair.slice(at + 1);
    if (key.endsWith("[]")) {
      fields[key.slice(0, -2)] ??= [];
      fields[key.slice(0, -2)].push(value);
    } else fields[key] = value;
  } else if (arg === "-H" || arg === "--header") {
    const header = args[++i];
    const at = header.indexOf(":");
    headers[header.slice(0, at).trim().toLowerCase()] = header.slice(at + 1).trim();
  } else path = arg;
}
method ??= Object.keys(fields).length ? "POST" : "GET";
const url = new URL(
  path.replace("{owner}", "example").replace("{repo}", "project"),
  "https://api.github.invalid/",
);

if (
  existsSync("gh-fail-page") &&
  url.searchParams.get("page") === readFileSync("gh-fail-page", "utf8").trim()
)
  fail("gh: Bad Gateway (HTTP 502)", 502);

if (existsSync("gh-fail-path")) {
  const [failing, path] = readFileSync("gh-fail-path", "utf8").trim().split(" ");
  const failed = path
    ? (method ?? "GET") === failing && url.pathname.includes(path)
    : url.pathname.includes(failing);
  if (failed) fail("gh: Not Found (HTTP 404)", 404);
}

while (
  existsSync("gh-hold-path") &&
  url.pathname.includes(readFileSync("gh-hold-path", "utf8").trim())
)
  await new Promise((done) => setTimeout(done, 50));

while (
  method === "GET" &&
  url.pathname.endsWith("/issues") &&
  existsSync("gh-hold-reads")
)
  await new Promise((done) => setTimeout(done, 50));

// One call at a time reads, changes and writes the repo file, as GitHub keeps every change: a
// call that read the file while another was changing it would write back the older copy.
const LOCK = `${REPO_FILE}.lock`;
for (;;) {
  try {
    mkdirSync(LOCK);
    break;
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    await new Promise((done) => setTimeout(done, 5));
  }
}
const unlock = () => rmdirSync(LOCK);
process.on("exit", unlock);
process.on("SIGTERM", () => process.exit(143)); // a call killed for taking too long unlocks too

const repo = existsSync(REPO_FILE)
  ? JSON.parse(readFileSync(REPO_FILE, "utf8"))
  : { nextNumber: 41, issues: [], labels: [] };
let changed = false;

const asJson = (issue) => ({
  id: issue.number * 1000,
  number: issue.number,
  title: issue.title,
  body: issue.body,
  state: issue.state,
  state_reason: issue.stateReason,
  labels: issue.labels.map((name) => ({ name })),
  author_association: issue.authorAssociation ?? "OWNER",
  html_url: `https://github.com/example/project/issues/${issue.number}`,
});
const issueNumbered = (n) => repo.issues.find((issue) => issue.number === Number(n));
const notFound = [404, { message: "Not Found" }];

function labels() {
  if (method === "GET") return [200, repo.labels];
  if (existsSync("gh-no-labels")) return [403, { message: "Resource not accessible" }];
  if (repo.labels.some((l) => l.name === fields.name))
    return [422, { message: "Validation Failed" }];
  const label = {
    name: fields.name,
    color: fields.color ?? "ededed",
    description: fields.description ?? "",
  };
  repo.labels.push(label);
  changed = true;
  return [201, label];
}

function issues() {
  if (method === "POST") {
    const issue = {
      number: repo.nextNumber++,
      title: fields.title ?? "",
      body: fields.body ?? "",
      state: "open",
      stateReason: null,
      labels: fields.labels ?? [],
      subIssues: [],
      blockedBy: [],
    };
    repo.issues.push(issue);
    changed = true;
    return [201, asJson(issue)];
  }
  const want = url.searchParams.get("labels")?.split(",").filter(Boolean) ?? [];
  const state = url.searchParams.get("state") ?? "open";
  const list = repo.issues
    .filter((issue) => want.every((label) => issue.labels.includes(label)))
    .filter((issue) => state === "all" || issue.state === state);
  const perPage = Number(url.searchParams.get("per_page") ?? 30);
  const page = Number(url.searchParams.get("page") ?? 1);
  return [200, list.slice((page - 1) * perPage, page * perPage).map(asJson)];
}

function oneIssue(issue, sub, subId, rest) {
  if (sub === undefined) {
    if (method === "PATCH") {
      for (const key of ["title", "body", "state"])
        if (key in fields) issue[key] = fields[key];
      if ("state_reason" in fields) issue.stateReason = fields.state_reason;
      if ("labels" in fields) issue.labels = fields.labels;
      if (fields.state === "open") issue.stateReason = null;
      changed = true;
    }
    return [200, asJson(issue)];
  }
  if (sub === "labels") {
    if (method === "POST") {
      for (const name of fields.labels ?? [])
        if (!issue.labels.includes(name)) issue.labels.push(name);
      changed = true;
    } else if (method === "DELETE") {
      const name = decodeURIComponent(subId ?? "");
      if (!issue.labels.includes(name)) return [404, { message: "Label does not exist" }];
      issue.labels = issue.labels.filter((label) => label !== name);
      changed = true;
    }
    return [200, issue.labels.map((name) => ({ name }))];
  }
  if (sub === "sub_issues") {
    if (method === "POST") {
      const child = repo.issues.find(
        (i) => i.number * 1000 === Number(fields.sub_issue_id),
      );
      if (!child) return [422, { message: "Validation Failed" }];
      issue.subIssues.push(child.number);
      changed = true;
      return [201, asJson(issue)];
    }
    return [200, issue.subIssues.map(issueNumbered).filter(Boolean).map(asJson)];
  }
  if (sub === "timeline" && subId === undefined) return timeline(issue);
  if (sub === "dependencies" && subId === "blocked_by" && rest === undefined)
    return [200, issue.blockedBy.map(issueNumbered).filter(Boolean).map(asJson)];
  return notFound;
}

const pullUrl = (n) => `https://github.com/example/project/pull/${n}`;

/** A pull request as GitHub's issue list and timeline show one: an issue with `pull_request`. */
const pullAsIssue = (pull) => ({
  number: pull.number,
  title: pull.title,
  body: pull.body,
  state: pull.state,
  html_url: pullUrl(pull.number),
  pull_request: {
    url: `https://api.github.invalid/repos/example/project/pulls/${pull.number}`,
    html_url: pullUrl(pull.number),
    merged_at: pull.merged ? "2026-12-13T00:00:00Z" : null,
  },
});

/** An issue's timeline: a cross-reference from each pull request whose body mentions it. */
function timeline(issue) {
  const mentions = new RegExp(`#${issue.number}(?!\\d)`);
  const events = (repo.pulls ?? [])
    .filter((pull) => mentions.test(pull.body))
    .map((pull) => ({
      event: "cross-referenced",
      source: { type: "issue", issue: pullAsIssue(pull) },
    }));
  const perPage = Number(url.searchParams.get("per_page") ?? 30);
  const page = Number(url.searchParams.get("page") ?? 1);
  return [200, events.slice((page - 1) * perPage, page * perPage)];
}

function onePull(number) {
  const pull = (repo.pulls ?? []).find((each) => each.number === Number(number));
  if (!pull) return notFound;
  return [
    200,
    {
      number: pull.number,
      title: pull.title,
      body: pull.body,
      state: pull.state,
      merged: pull.merged,
      html_url: pullUrl(pull.number),
      head: {
        ref: pull.branch,
        sha: headSha(pull),
        repo: { html_url: "https://github.com/example/project" },
      },
    },
  ];
}

/** A pull request's head commit, made up from its number. */
const headSha = (pull) => `${String(pull.number).padStart(4, "0")}${"0".repeat(36)}`;

/** The check runs on a pull request's head commit (ticket 657), a page at a time. */
function checkRuns(sha) {
  const pull = (repo.pulls ?? []).find((each) => headSha(each) === sha);
  if (!pull) return notFound;
  const runs = (pull.checks ?? []).map((each, index) => ({ id: index + 1, ...each }));
  const perPage = Number(url.searchParams.get("per_page") ?? 30);
  const page = Number(url.searchParams.get("page") ?? 1);
  return [
    200,
    {
      total_count: runs.length,
      check_runs: runs.slice((page - 1) * perPage, page * perPage),
    },
  ];
}

function route() {
  const [r, owner, name, kind, number, sub, subId, rest] = url.pathname
    .split("/")
    .filter(Boolean);
  if (r !== "repos" || owner !== "example" || name !== "project") return notFound;
  if (kind === "labels" && number === undefined) return labels();
  if (kind === "pulls" && number !== undefined && sub === undefined)
    return onePull(number);
  if (kind === "commits" && number !== undefined && sub === "check-runs")
    return checkRuns(number);
  if (kind !== "issues") return notFound;
  if (number === undefined) return issues();
  const issue = issueNumbered(number);
  return issue ? oneIssue(issue, sub, subId, rest) : notFound;
}

const [answered, body] = route();
if (changed) {
  // Tests read the repo file without the lock (fake-repo.ts), so it is replaced whole: written
  // beside it, then renamed over it. writeFileSync alone empties the file before it writes, and a
  // read in between would see a file cut short (ticket 347).
  const written = `${REPO_FILE}.${process.pid}.tmp`;
  writeFileSync(written, JSON.stringify(repo, null, 2));
  renameSync(written, REPO_FILE);
}
process.off("exit", unlock);
unlock();
// GitHub made the change but the answer was lost on the way, as a timeout or dropped connection (#787).
if (changed && existsSync("gh-fail-answers")) fail("gh: Bad Gateway (HTTP 502)", 502);
// Holds a change's answer, after GitHub made it; the file may name "METHOD /path-ending" to hold only those.
const holdsAnswer = () => {
  if (!existsSync("gh-hold-answers")) return false;
  const [held, ending] = readFileSync("gh-hold-answers", "utf8").trim().split(" ");
  return !held || (method === held && url.pathname.endsWith(ending));
};
while (changed && holdsAnswer()) await new Promise((done) => setTimeout(done, 50));
const text = JSON.stringify(body);
const etag = `W/"${createHash("sha1").update(text).digest("hex")}"`;
const status =
  method === "GET" && answered === 200 && headers["if-none-match"] === etag
    ? 304
    : answered;
const reasons = {
  200: "OK",
  201: "Created",
  304: "Not Modified",
  404: "Not Found",
  422: "Unprocessable Entity",
};
if (include) {
  process.stdout.write(`HTTP/2.0 ${status} ${reasons[status]}\n`);
  process.stdout.write(
    `Content-Type: application/json; charset=utf-8\nEtag: ${etag}\n\n`,
  );
}
if (status !== 304) process.stdout.write(text);
record(status);
if (status > 299) {
  // exitCode, not exit(): a pipe takes stdout's write after this script would have ended.
  process.stderr.write(
    status === 304 ? "gh: HTTP 304\n" : `gh: ${body.message} (HTTP ${status})\n`,
  );
  process.exitCode = 1;
}
