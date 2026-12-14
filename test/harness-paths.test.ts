/**
 * The harness's folders are their real paths (ticket 389). On macOS the temp folder is under
 * /var, a link to /private/var, and a program reports its working folder by the real path, so a
 * test comparing that with a folder named through the link fails on the Host's own install.
 */
import { mkdtempSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { startHarness } from "./harness.ts";

const saved = process.env.TMPDIR;
let made: string | undefined;

afterEach(() => {
  if (saved === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = saved;
  if (made) rmSync(made, { recursive: true, force: true });
});

test("with the temp folder reached through a link, the project folder is its real path", async () => {
  made = mkdtempSync(join(tmpdir(), "kf-linked-"));
  symlinkSync(made, join(made, "link"));
  process.env.TMPDIR = join(made, "link");
  const h = await startHarness();
  try {
    expect(h.project).toBe(realpathSync(h.project));
  } finally {
    await h.close();
  }
});
