/**
 * `pnpm demo` (#44): builds the app, records every demo in demos/ and writes one MP4 per demo
 * to demos/out, named after the demo file, so it plays on an iPhone.
 *
 * `pnpm demo --before <ref> [file]` (ticket 187) also records each demo against the web app as it
 * was at `<ref>`, and writes `NNN-name-before.mp4` and `NNN-name-compare.mp4`, before and after
 * side by side. Only the web app is taken from `<ref>`; the server is this branch's, so it suits
 * changes to the UI.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const results = "test-results/demos";
const out = "demos/out";
const args = process.argv.slice(2);
const beforeAt = args.indexOf("--before");
const beforeRef = beforeAt >= 0 ? args[beforeAt + 1] : undefined;
if (beforeAt >= 0 && !beforeRef)
  throw new Error("--before needs a commit, branch or tag");
const only =
  beforeAt >= 0 ? args.filter((_, i) => i !== beforeAt && i !== beforeAt + 1) : args;

mkdirSync(out, { recursive: true });
const run = (
  cmd: string,
  cmdArgs: string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
) =>
  execFileSync(cmd, cmdArgs, {
    stdio: "inherit",
    cwd: options.cwd,
    env: options.env ?? process.env,
  });

/** Records the demos into `results`, then writes one MP4 per demo, its name ending in `suffix`. */

/** One encoding for every video: a phone plays it, and it starts before it has all loaded. */
const ENCODE = [
  "-c:v",
  "libx264",
  "-pix_fmt",
  "yuv420p",
  "-crf",
  "26",
  "-movflags",
  "+faststart",
];

function record(env: NodeJS.ProcessEnv, suffix: string): string[] {
  rmSync(results, { recursive: true, force: true });
  run(
    "pnpm",
    ["exec", "playwright", "test", "-c", "demos/playwright.config.ts", ...only],
    { env },
  );
  const written: string[] = [];
  for (const dir of readdirSync(results)) {
    const video = join(results, dir, "video.webm");
    if (!statSync(video, { throwIfNoEntry: false })) continue;
    // Playwright names the folder after the file and the test: keep the file's number and slug.
    const name = dir.match(/^(\d{3}-[a-z0-9-]+)\.demo/)?.[1] ?? dir;
    const mp4 = join(out, `${name}${suffix}.mp4`);
    // H.264 in yuv420p needs even sides; a viewport may have an odd one.
    run("ffmpeg", [
      "-y",
      "-loglevel",
      "error",
      "-i",
      video,
      "-vf",
      "pad=ceil(iw/2)*2:ceil(ih/2)*2",
      ...ENCODE,
      mp4,
    ]);
    console.log(`wrote ${mp4}`);
    written.push(name);
  }
  return written;
}

if (beforeRef) {
  // The earlier web app, built in a worktree of its own that shares this checkout's packages.
  const tree = mkdtempSync(join(tmpdir(), "k-factory-before-"));
  run("git", ["worktree", "add", "--detach", tree, beforeRef]);
  try {
    if (!existsSync(join(tree, "node_modules")))
      symlinkSync(resolve("node_modules"), join(tree, "node_modules"), "dir");
    run("pnpm", ["build:web"], { cwd: tree });
    record(
      { ...process.env, DEMO_SIDE: "before", DEMO_WEB_DIR: join(tree, "dist/web") },
      "-before",
    );
  } finally {
    run("git", ["worktree", "remove", "--force", tree]);
  }
}

run("pnpm", ["build"]);
for (const name of record(
  beforeRef ? { ...process.env, DEMO_SIDE: "after" } : process.env,
  "",
)) {
  const before = join(out, `${name}-before.mp4`);
  if (!beforeRef || !existsSync(before)) continue;
  const after = join(out, `${name}.mp4`);
  const compare = join(out, `${name}-compare.mp4`);
  const seconds = (file: string) =>
    Number(
      execFileSync("ffprobe", [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "csv=p=0",
        file,
      ]).toString(),
    );
  const longest = Math.max(seconds(before), seconds(after));
  // Before on the left, after on the right, with a gap; the shorter one holds its last frame.
  const hold = "tpad=stop_mode=clone:stop_duration=60";
  run("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-i",
    before,
    "-i",
    after,
    "-filter_complex",
    `[0:v]pad=iw+16:ih:0:0:color=black,${hold}[l];[1:v]${hold}[r];[l][r]hstack=inputs=2,pad=ceil(iw/2)*2:ceil(ih/2)*2`,
    "-t",
    String(longest),
    ...ENCODE,
    compare,
  ]);
  console.log(`wrote ${compare}`);
}
