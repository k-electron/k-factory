// `pnpm docs:walkthroughs` (ticket 793): after e2e/walkthrough.spec.ts has recorded the walk
// (RECORD_WALKTHROUGH=1), turns each Device's video into the animated picture the README shows,
// `docs/walkthroughs/<device>.webp`, from its first step on. GitHub won't play a repo's video in
// a README, but shows an animated WebP. Needs ffmpeg with libwebp, on the build box only.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const recordings = resolve(root, ".runtime/walkthroughs");
const out = resolve(root, "docs/walkthroughs");
mkdirSync(out, { recursive: true });

/** How wide each picture is: the phone at its own width, the desktop small enough to load fast. */
const WIDTH = { phone: 412, desktop: 960 } as const;

for (const device of ["phone", "desktop"] as const) {
  const { video, startSeconds } = JSON.parse(
    readFileSync(resolve(recordings, `${device}.json`), "utf8"),
  ) as { video: string; startSeconds: number };
  const picture = resolve(out, `${device}.webp`);
  execFileSync("ffmpeg", [
    ...["-v", "error", "-y", "-ss", String(startSeconds), "-i", video],
    ...["-vf", `fps=12,scale=${WIDTH[device]}:-2:flags=lanczos`],
    ...["-c:v", "libwebp_anim", "-loop", "0", "-q:v", "70", "-compression_level", "6"],
    picture,
  ]);
  console.log(
    `walkthroughs: wrote docs/walkthroughs/${device}.webp (${Math.round(statSync(picture).size / 1024)} KB)`,
  );
}
