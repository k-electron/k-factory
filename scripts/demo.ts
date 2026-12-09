/**
 * `pnpm demo` (#44): builds the app, records every demo in demos/ and writes one MP4 per demo
 * to demos/out, named after the demo file, so it plays on an iPhone.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const results = "test-results/demos";
const out = "demos/out";
const only = process.argv.slice(2);

rmSync(results, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const run = (cmd: string, args: string[]) =>
  execFileSync(cmd, args, { stdio: "inherit", env: process.env });

run("pnpm", ["build"]);
run("pnpm", ["exec", "playwright", "test", "-c", "demos/playwright.config.ts", ...only]);

for (const dir of readdirSync(results)) {
  const video = join(results, dir, "video.webm");
  if (!statSync(video, { throwIfNoEntry: false })) continue;
  // Playwright names the folder after the file and the test: keep the file's number and slug.
  const name = dir.match(/^(\d{3}-[a-z0-9-]+)\.demo/)?.[1] ?? dir;
  const mp4 = join(out, `${name}.mp4`);
  run("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-i",
    video,
    // H.264 in yuv420p needs even sides; the Pixel 7 viewport is 839 tall.
    "-vf",
    "pad=ceil(iw/2)*2:ceil(ih/2)*2",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "26",
    "-movflags",
    "+faststart",
    mp4,
  ]);
  console.log(`wrote ${mp4}`);
}
