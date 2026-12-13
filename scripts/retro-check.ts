// `node scripts/retro-check.ts [retros folder]` (ticket 387): fails a pull request that closes a
// ticket without adding its retro. CI runs it on each pull request with the PR's body in
// PR_BODY, on the PR's merge commit, so a retro already on main counts. Exit 1 says which
// file to add; a body that closes nothing passes. The rule itself is in retro-check-lib.ts.
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { retroProblem } from "./retro-check-lib.ts";
import { fail } from "./script-lib.ts";

const folder = process.argv[2] ?? resolve(import.meta.dirname, "../docs/retros");
const problem = retroProblem(process.env.PR_BODY ?? "", readdirSync(folder));
if (problem) fail("retro-check", problem, 1);
console.log("retro-check: the PR has its retro, or closes no ticket");
