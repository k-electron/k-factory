// Checks k-factory against the real Claude Code at the pinned version (ticket 412, spec 410,
// ADR 0053). CI's `claude-code` job runs it; it refuses to run anywhere else, so it never
// installs or runs the real program on a build box.
//
//   node scripts/claude-code-check.ts      on GitHub Actions only
//
// It installs the pinned package with this checkout's npm into the runner's temp folder, then,
// with an empty home, no account and no `ANTHROPIC_` variable:
// - runs every launch flag probe (`flagProbes`) in print mode: a refused flag shows as Claude
//   Code's `error: unknown option`, and the made-up flag must be refused;
// - searches the installed program for each settings key, hook event, matcher and variable on
//   the list, and for a made-up name, which must be missing;
// - installs Matt Pocock's plugin with the pinned Claude Code and looks for each skill a Stage,
//   k-factory's own development or Skills setup uses (ticket 528), and for a made-up one, which
//   must be missing.
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  CLAUDE_CODE_INPUTS,
  CLAUDE_CODE_PACKAGE,
  CLAUDE_CODE_VERSION,
  PLUGIN_SKILLS,
  SKILLS_PLUGIN,
  versionOf,
} from "../src/server/claude-code.ts";
import {
  type CheckResult,
  findNames,
  flagProbes,
  MADE_UP,
  refusal,
  report,
  skillsIn,
} from "./claude-code-check-lib.ts";

if (process.env.GITHUB_ACTIONS !== "true") {
  console.error(
    "claude-code-check: runs only on GitHub Actions, never on a build box (ADR 0053).",
  );
  process.exit(2);
}

/** The marketplace that holds Matt Pocock's plugin, added if Claude Code doesn't know it. */
const MARKETPLACE = "anthropics/claude-plugins-official";
/** How long one run of Claude Code may take before it counts as stuck. */
const RUN_MS = 90_000;

const work = mkdtempSync(join(process.env.RUNNER_TEMP ?? tmpdir(), "kf-claude-code-"));
const prefix = join(work, "package");
const home = join(work, "home");
mkdirSync(home, { recursive: true });

/** Only what a run needs: no account, no key, no update, nothing extra on the network. */
const env: NodeJS.ProcessEnv = {
  PATH: process.env.PATH,
  HOME: home,
  TERM: "dumb",
  CI: "true",
  DISABLE_AUTOUPDATER: "1",
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
};

function run(program: string, args: string[]): { status: number | null; output: string } {
  const ran = spawnSync(program, args, {
    env,
    cwd: work,
    input: "",
    encoding: "utf8",
    timeout: RUN_MS,
    maxBuffer: 16 * 1024 * 1024,
  });
  const output = `${ran.stdout ?? ""}${ran.stderr ?? ""}`;
  return {
    status: ran.status,
    output: ran.error ? `${output}\n(${ran.error.message})` : output,
  };
}

function show(title: string, output: string, lines = 8): void {
  console.log(`--- ${title}`);
  console.log(output.trim().split("\n").slice(0, lines).join("\n") || "(no output)");
}

const results: CheckResult[] = [];

console.log(
  `claude-code-check: installing ${CLAUDE_CODE_PACKAGE}@${CLAUDE_CODE_VERSION}`,
);
const install = spawnSync(
  "npm",
  [
    "install",
    "--no-fund",
    "--no-audit",
    "--prefix",
    prefix,
    `${CLAUDE_CODE_PACKAGE}@${CLAUDE_CODE_VERSION}`,
  ],
  { stdio: "inherit", env: { ...env, HOME: process.env.HOME } },
);
if (install.status !== 0) {
  console.error("claude-code-check: the install failed");
  process.exit(1);
}
const claude = join(prefix, "node_modules", ".bin", "claude");

const version = run(claude, ["--version"]);
show("claude --version", version.output);
results.push({
  what: "the installed version",
  ok: versionOf(version.output) === CLAUDE_CODE_VERSION,
  detail: `${versionOf(version.output) ?? "none"}, pinned ${CLAUDE_CODE_VERSION}`,
});

for (const probe of flagProbes()) {
  const ran = run(claude, [...probe.args, "--print", "k-factory flag check"]);
  show(`${probe.name} (exit ${ran.status})`, ran.output);
  const refused = refusal(ran.output);
  if (probe.control)
    results.push({
      what: `the made-up flag ${MADE_UP.flag}`,
      ok: refused !== null,
      detail: refused ? "turned away" : "not turned away, so no refusal could be seen",
    });
  else
    results.push({
      what: `flags ${probe.name}`,
      ok: refused === null && ran.status !== null,
      detail: refused ?? (ran.status === null ? "the run didn't end" : "accepted"),
    });
}

/**
 * Every file under `dir`. A link to a folder is followed once, since a plugin's cache may link
 * to its files; a link to a file is left out, as `node_modules/.bin` links to the program.
 */
function files(dir: string, seen = new Set<string>()): string[] {
  const real = realpathSync(dir);
  if (seen.has(real)) return [];
  seen.add(real);
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (lstatSync(path).isSymbolicLink())
      return existsSync(path) && statSync(path).isDirectory() ? files(path, seen) : [];
    return statSync(path).isDirectory() ? files(path, seen) : [path];
  });
}

const named = [
  ...CLAUDE_CODE_INPUTS.settings.map((name) => ({ kind: "settings key", name })),
  ...CLAUDE_CODE_INPUTS.hookEvents.map((name) => ({ kind: "hook event", name })),
  ...CLAUDE_CODE_INPUTS.hookMatchers.map((name) => ({ kind: "hook matcher", name })),
  ...CLAUDE_CODE_INPUTS.environment.map((name) => ({ kind: "variable", name })),
  ...CLAUDE_CODE_INPUTS.hookVariables.map((name) => ({ kind: "variable", name })),
];
const found = new Set<string>();
const sought = [...named.map((each) => each.name), MADE_UP.name];
for (const file of files(join(prefix, "node_modules"))) {
  const missing = sought.filter((name) => !found.has(name));
  if (missing.length === 0) break;
  for (const name of findNames(readFileSync(file), missing)) found.add(name);
}
for (const { kind, name } of named)
  results.push({
    what: `${kind} ${name}`,
    ok: found.has(name),
    detail: found.has(name) ? "in the program's code" : "not in the program's code",
  });
results.push({
  what: `the made-up name ${MADE_UP.name}`,
  ok: !found.has(MADE_UP.name),
  detail: found.has(MADE_UP.name)
    ? "found, so a missing name couldn't be seen"
    : "missing",
});

let plugin = run(claude, ["plugin", "install", SKILLS_PLUGIN]);
show(`plugin install ${SKILLS_PLUGIN} (exit ${plugin.status})`, plugin.output);
if (plugin.status !== 0) {
  const added = run(claude, ["plugin", "marketplace", "add", MARKETPLACE]);
  show(`plugin marketplace add ${MARKETPLACE} (exit ${added.status})`, added.output);
  plugin = run(claude, ["plugin", "install", SKILLS_PLUGIN]);
  show(`plugin install ${SKILLS_PLUGIN} (exit ${plugin.status})`, plugin.output);
}
results.push({
  what: `the plugin ${SKILLS_PLUGIN}`,
  ok: plugin.status === 0,
  detail: plugin.status === 0 ? "installed" : "didn't install",
});
const installed = existsSync(join(home, ".claude")) ? files(join(home, ".claude")) : [];
const skillFiles = installed.filter((path) => path.endsWith("/SKILL.md"));
// Where the plugin put its skills, or, when it put none, what it did put: the next run's clue.
show(
  `${skillFiles.length} SKILL.md files in the empty home`,
  (skillFiles.length > 0 ? skillFiles : installed).join("\n"),
  40,
);
const skills = skillsIn(SKILLS_PLUGIN, skillFiles);
for (const skill of [...PLUGIN_SKILLS, MADE_UP.skill]) {
  const madeUp = skill === MADE_UP.skill;
  results.push({
    what: `${madeUp ? "the made-up skill" : "skill"} /${skill}`,
    ok: madeUp ? !skills.has(skill) : skills.has(skill),
    detail: skills.has(skill) ? "in the plugin" : "not in the plugin",
  });
}

const { passed, summary } = report(results);
console.log(`\n${summary}`);
for (const result of results)
  console.log(`${result.ok ? "ok  " : "FAIL"} ${result.what}: ${result.detail}`);
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
process.exit(passed ? 0 : 1);
