// `node scripts/browser-install.ts chromium|webkit`: CI's browser jobs install their Playwright
// browser into `.runtime/ms-playwright` (cached on the lockfile) and the system packages it
// needs, without failing when a third-party apt source on the runner is down (issue 489). For
// GitHub's Ubuntu runners, where `sudo` asks nothing; locally, `pnpm test:e2e:install`.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { type Browser, installBrowser } from "./browser-install-lib.ts";
import { fail } from "./script-lib.ts";

const root = resolve(import.meta.dirname, "..");
const browser = process.argv[2];
if (browser !== "chromium" && browser !== "webkit")
  fail("browser-install", "usage: browser-install.ts chromium|webkit", 2);

const env = {
  ...process.env,
  PLAYWRIGHT_BROWSERS_PATH: resolve(root, ".runtime/ms-playwright"),
};
try {
  installBrowser(
    browser as Browser,
    (command, args) => {
      console.log(`browser-install: ${[command, ...args].join(" ")}`);
      const ran = spawnSync(command, args, { cwd: root, env, encoding: "utf8" });
      const output = `${ran.stdout ?? ""}${ran.stderr ?? ""}`;
      process.stdout.write(output);
      return { status: ran.status ?? 1, output };
    },
    (line) => console.log(`::warning::${line}`),
  );
} catch (error) {
  fail("browser-install", (error as Error).message, 1);
}
