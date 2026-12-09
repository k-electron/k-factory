#!/usr/bin/env node
// A stand-in for the GitHub CLI. It knows `gh issue create --title T --body B`: it records
// its arguments and folder in $KF_TEST_LOG/gh-calls.jsonl and prints a new Issue's URL, as
// gh does. In a folder holding a file called `no-github` it fails as gh does in a folder with
// no GitHub remote. While the folder holds `gh-hold` it waits, like a slow network; with
// `gh-silent` it fails without a word.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const log = process.env.KF_TEST_LOG;
const args = process.argv.slice(2);
if (log) {
  appendFileSync(
    join(log, "gh-calls.jsonl"),
    `${JSON.stringify({ args, cwd: process.cwd() })}\n`,
  );
}
if (args[0] !== "issue" || args[1] !== "create") {
  process.stderr.write(`unknown command ${args.join(" ")}\n`);
  process.exit(1);
}
while (existsSync("gh-hold")) await new Promise((done) => setTimeout(done, 50));
if (existsSync("gh-silent")) process.exit(1);
if (existsSync("no-github")) {
  process.stderr.write("no git remotes found\n");
  process.exit(1);
}
const counter = join(log ?? ".", "gh-count");
const next = existsSync(counter) ? Number(readFileSync(counter, "utf8")) + 1 : 41;
writeFileSync(counter, String(next));
process.stdout.write(`https://github.com/example/project/issues/${next}\n`);
