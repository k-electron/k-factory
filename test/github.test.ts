import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { GitHub, issueNumber } from "../src/server/github.ts";
import { stageLabel } from "../src/server/stage-label.ts";
import { editRepo, ghCalls, readRepo } from "./fixtures/fake-repo.ts";

/**
 * #85: one GitHub module runs `gh api` against a Workspace's repo, and the stand-in for `gh` is a
 * stateful fake GitHub that keeps the repo in a file in the project folder.
 */
let root: string;
let folder: string;
let github: GitHub;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "kf-github-"));
  folder = join(root, "project");
  mkdirSync(folder);
  process.env.KF_TEST_LOG = root;
  github = new GitHub(resolve("test/fixtures/fake-gh.mjs"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

test("opening an Idea's Issue puts it in the folder's repo and names it by number", async () => {
  expect(await github.openIdeaIssue(folder, "Dark mode", "Follow the system")).toEqual({
    issue: "#41",
  });
  expect(await github.openIdeaIssue(folder, "Search", "")).toEqual({ issue: "#42" });
  expect(readRepo(folder).issues).toMatchObject([
    { number: 41, title: "Dark mode", body: "Follow the system", state: "open" },
    { number: 42, title: "Search", body: "", state: "open" },
  ]);
  expect(ghCalls(root).every((call) => call.args[0] === "api")).toBe(true);
});

test("an Idea's Issue is labelled idea, and the label is made once per folder", async () => {
  expect(await github.openIdeaIssue(folder, "Dark mode", "")).toEqual({ issue: "#41" });
  expect(await github.openIdeaIssue(folder, "Search", "")).toEqual({ issue: "#42" });
  const repo = readRepo(folder);
  expect(repo.issues.map((issue) => issue.labels)).toEqual([["idea"], ["idea"]]);
  expect(repo.labels).toMatchObject([{ name: "idea" }]);
  const labelPosts = ghCalls(root).filter((call) => call.args[1]?.endsWith("/labels"));
  expect(labelPosts).toHaveLength(1);
});

test("a label that is already there is no error", async () => {
  editRepo(folder, (repo) => {
    repo.labels.push({ name: "idea", color: "000000", description: "Mine" });
  });
  expect(await github.openIdeaIssue(folder, "Dark mode", "")).toEqual({ issue: "#41" });
  expect(readRepo(folder).labels).toMatchObject([{ name: "idea", color: "000000" }]);
});

test("a repo where the label can't be made still gets the Issue, and tries the label again", async () => {
  writeFileSync(join(folder, "gh-no-labels"), "");
  expect(await github.openIdeaIssue(folder, "Dark mode", "")).toEqual({ issue: "#41" });
  rmSync(join(folder, "gh-no-labels"));
  expect(await github.openIdeaIssue(folder, "Search", "")).toEqual({ issue: "#42" });
  expect(readRepo(folder).labels).toMatchObject([{ name: "idea" }]);
});

test("a snapshot reads the repo's idea Issues, and an unchanged repo answers from its ETag", async () => {
  editRepo(folder, (repo) => {
    repo.issues.push(
      { ...blank, number: 7, title: "Dark mode", labels: ["idea", "stage:spec"] },
      { ...blank, number: 8, title: "Not an Idea", labels: ["bug"] },
      { ...blank, number: 9, title: "Shipped", state: "closed", labels: ["idea"] },
    );
  });
  const first = await github.readIdeaIssues(folder);
  expect(first).toMatchObject({
    issues: [
      { number: 7, title: "Dark mode", labels: ["idea", "stage:spec"], state: "open" },
      { number: 9, title: "Shipped", state: "closed" },
    ],
  });
  expect(first).not.toHaveProperty("issues.2");

  expect(await github.readIdeaIssues(folder)).toEqual({ unchanged: true });
  expect(ghCalls(root).at(-1)?.status).toBe(304);

  editRepo(folder, (repo) => {
    const issue = repo.issues.find((i) => i.number === 7);
    if (issue) issue.title = "Dark theme";
  });
  expect(await github.readIdeaIssues(folder)).toMatchObject({
    issues: [{ number: 7, title: "Dark theme" }, { number: 9 }],
  });
});

test("a snapshot of a folder with no GitHub repo says why, and that there is no repo", async () => {
  writeFileSync(join(folder, "no-github"), "");
  expect(await github.readIdeaIssues(folder)).toEqual({
    error: expect.stringContaining("no git remotes found"),
    noRepo: true,
  });
});

test("a snapshot that fails partway keeps no ETag, so the next read is a full one", async () => {
  editRepo(folder, (repo) => {
    for (let number = 1; number <= 101; number++)
      repo.issues.push({ ...blank, number, title: `Idea ${number}`, labels: ["idea"] });
  });
  writeFileSync(join(folder, "gh-fail-page"), "2");
  expect(await github.readIdeaIssues(folder)).toMatchObject({
    error: expect.any(String),
  });
  rmSync(join(folder, "gh-fail-page"));
  const again = await github.readIdeaIssues(folder);
  expect("issues" in again && again.issues).toHaveLength(101);
});

test("only the GitHub module runs gh", () => {
  // Wiring may pass the program's name along; running it takes a child process.
  const dir = resolve("src/server");
  const runsGh = readdirSync(dir)
    .filter((file) => file.endsWith(".ts"))
    .filter((file) => {
      const code = readFileSync(join(dir, file), "utf8");
      return code.includes("node:child_process") && /ghProgram|"gh"/.test(code);
    });
  expect(runsGh).toEqual(["github.ts"]);
});

const blank = {
  number: 0,
  title: "",
  body: "",
  state: "open" as const,
  stateReason: null,
  labels: [] as string[],
  subIssues: [] as number[],
  blockedBy: [] as number[],
};

test("a Stage's label is its name in lower case, its words joined by hyphens", () => {
  expect(stageLabel("Write the spec").name).toBe("stage:write-the-spec");
  expect(stageLabel("  Café & Co. ").name).toBe("stage:café-co");
  expect(stageLabel("???").name).toBe("stage:???");
});

test("an Issue's number is read from a reference such as #12, and nothing else", () => {
  expect(issueNumber("#12")).toBe(12);
  expect(issueNumber(" #7 ")).toBe(7);
  expect(issueNumber("12")).toBeUndefined();
  expect(issueNumber("https://github.com/example/project/issues/12")).toBeUndefined();
});

test("the fake keeps every change when gh calls run at once, as GitHub does", async () => {
  editRepo(folder, (repo) => {
    for (let n = 1; n <= 12; n++) {
      repo.issues.push({
        number: n,
        title: "",
        body: "",
        state: "open",
        stateReason: null,
        labels: [],
        subIssues: [],
        blockedBy: [],
      });
    }
  });
  const numbers = readRepo(folder).issues.map((issue) => issue.number);
  await Promise.all(
    numbers.map((number) =>
      github.editIssueText({ folder, number }, { title: `#${number}` }),
    ),
  );
  const titles = readRepo(folder).issues.map((issue) => issue.title);
  expect(titles).toEqual(numbers.map((number) => `#${number}`));
});
