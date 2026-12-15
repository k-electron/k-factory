import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { ROOT } from "./sources.ts";

/**
 * Tickets 496 and 489: a CI job fails only on what it checks. Unit and e2e jobs never run
 * OSV-Scanner (its own workflow scans with Google's action), so a refused download of the
 * scanner mustn't fail them; and the e2e job's `--with-deps` refreshes apt, so a third-party
 * apt source on the runner that is down mustn't fail it either.
 */
const planted: string[] = [];
afterAll(() => {
  for (const root of planted) rmSync(root, { recursive: true, force: true });
});

const executable = (path: string, text: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  chmodSync(path, 0o755);
};

/**
 * A checkout with bootstrap.sh and its pins, whose Node and pnpm are already in `.runtime/`
 * (stand-ins), and a `curl` on PATH that is refused, as the runner's was: whatever bootstrap
 * still downloads fails.
 */
function checkout(): { root: string; env: NodeJS.ProcessEnv } {
  const root = mkdtempSync(join(tmpdir(), "bootstrap-"));
  planted.push(root);
  for (const file of [
    "scripts/bootstrap.sh",
    "scripts/osv-scanner.sha256",
    ".node-version",
  ]) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    copyFileSync(join(ROOT, file), join(root, file));
  }
  copyFileSync(join(ROOT, "package.json"), join(root, "package.json"));
  const version = readFileSync(join(ROOT, ".node-version"), "utf8").trim();
  const pnpm = JSON.parse(
    readFileSync(join(ROOT, "package.json"), "utf8"),
  ).packageManager.slice("pnpm@".length);
  const os = process.platform === "darwin" ? "darwin" : "linux";
  const arch = process.arch === "arm64" ? "arm64" : "x64";
  const node = join(root, ".runtime", `node-v${version}-${os}-${arch}`, "bin");
  executable(join(node, "node"), `#!/bin/sh\necho v${version}\n`);
  executable(join(node, "npm"), "#!/bin/sh\nexit 1\n");
  executable(join(node, "npx"), "#!/bin/sh\nexit 1\n");
  executable(
    join(root, ".runtime/pnpm/node_modules/.bin/pnpm"),
    `#!/bin/sh\necho ${pnpm}\n`,
  );
  const bin = join(root, "fake-bin");
  executable(
    join(bin, "curl"),
    "#!/bin/sh\necho 'curl: (22) The requested URL returned error: 403' >&2\nexit 22\n",
  );
  return { root, env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } };
}

const bootstrap = (args: string[]) => {
  const { root, env } = checkout();
  const run = spawnSync("sh", [join(root, "scripts/bootstrap.sh"), ...args], {
    env,
    encoding: "utf8",
  });
  return { root, run };
};

/** Every `scripts/bootstrap.sh` line in the workflows and the shared setup action. */
function bootstrapLines(): string[] {
  const files = [
    ...readdirSync(join(ROOT, ".github/workflows")).map(
      (name) => `.github/workflows/${name}`,
    ),
    ".github/actions/setup/action.yml",
  ];
  return files.flatMap((file) =>
    readFileSync(join(ROOT, file), "utf8")
      .split("\n")
      .filter((line) => line.includes("scripts/bootstrap.sh"))
      .map((line) => `${file}: ${line.trim()}`),
  );
}

describe("a CI job fails only on what it checks (tickets 496, 489 and 602)", () => {
  test("bootstrap without the scanner installs Node and pnpm when the scanner's download is refused", () => {
    const { root, run } = bootstrap(["--no-osv-scanner"]);
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    expect(existsSync(join(root, ".runtime/bin/node"))).toBe(true);
    expect(existsSync(join(root, ".runtime/bin/pnpm"))).toBe(true);
    expect(
      readdirSync(join(root, ".runtime")).filter((name) => name.startsWith("osv")),
    ).toEqual([]);
  });

  test("bootstrap as the Owner runs it still fetches the scanner, and says so when it can't", () => {
    const { run } = bootstrap([]);
    expect(run.status).not.toBe(0);
    expect(run.stdout).toContain("downloading OSV-Scanner");
  });

  test("bootstrap refuses an argument it doesn't know", () => {
    const { run } = bootstrap(["--no-scanner"]);
    expect(run.status).toBe(2);
    expect(run.stderr).toContain("--no-osv-scanner");
  });

  test("no CI job downloads the scanner it never runs", () => {
    const lines = bootstrapLines();
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.filter((line) => !line.includes("--no-osv-scanner"))).toEqual([]);
  });

  for (const job of ["e2e", "iphone", "host"]) {
    test(`the ${job} job keeps only Ubuntu's own apt sources, then installs the browsers in limited tries`, () => {
      const workflow = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
      const steps = workflow.split(`\n  ${job}:\n`)[1]?.split(/\n {2}\S/)[0] ?? "";
      const sources = steps.indexOf("- run: sudo scripts/ci-apt-sources.sh");
      // Ticket 602: a slow mirror shows as a failed install, tried twice, not a cancelled shard.
      const deps = steps.indexOf(
        "- run: node scripts/ci-browser-install.ts 120 pnpm test:e2e:install --with-deps --only-shell",
      );
      expect(sources).toBeGreaterThan(-1);
      expect(deps).toBeGreaterThan(sources);
      expect(steps).not.toContain("- run: pnpm test:e2e:install");
    });
  }

  /** Runs the browser install's tries around `command`, each cut at `seconds`. */
  const install = (seconds: string, command: string, env = process.env) =>
    spawnSync(
      process.execPath,
      [join(ROOT, "scripts/ci-browser-install.ts"), seconds, "sh", "-c", command],
      { encoding: "utf8", env },
    );

  test("the install's limit needs no `timeout` command, which a Mac doesn't have", () => {
    // The Owner's Mac runs these tests too, at install and each update: only sh and sleep are
    // on its way here.
    const bin = mkdtempSync(join(tmpdir(), "browser-install-bin-"));
    planted.push(bin);
    for (const tool of ["sh", "sleep"]) {
      const found = spawnSync("sh", ["-c", `command -v ${tool}`], { encoding: "utf8" });
      symlinkSync(found.stdout.trim(), join(bin, tool));
    }
    const started = Date.now();
    const run = install("1", "sleep 30", { ...process.env, PATH: bin });
    expect(run.status).toBe(1);
    expect(Date.now() - started).toBeLessThan(10_000);
    expect(run.stdout.match(/ran past 1 s/g)).toHaveLength(2);
  });

  test("a stuck browser install is cut at its limit, tried once more, and says it was the download", () => {
    const started = Date.now();
    const run = install("1", "sleep 30");
    expect(run.status).toBe(1);
    expect(Date.now() - started).toBeLessThan(10_000);
    expect(run.stdout.match(/ran past 1 s/g)).toHaveLength(2);
    expect(run.stdout).toContain(
      "::error::The browsers and their libraries didn't install in two tries",
    );
  });

  test("a try cut at its limit also stops its apt-get, which runs as root out of the stop's reach (#670)", () => {
    // PR #671's run: try 1's apt-get kept dpkg's lock on a slow mirror, past try 2's minute's wait.
    const bin = mkdtempSync(join(tmpdir(), "browser-install-sudo-"));
    planted.push(bin);
    const log = join(bin, "sudo.log");
    writeFileSync(join(bin, "sudo"), `#!/bin/sh\necho "$*" >> ${log}\n`, { mode: 0o755 });
    const run = install("1", "sleep 30", {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
    });
    expect(run.status).toBe(1);
    expect(readFileSync(log, "utf8")).toBe(
      "-n pkill -KILL -x apt-get\n-n pkill -KILL -x apt-get\n",
    );
  });

  test("a browser install that fails once passes on its second try", () => {
    const root = mkdtempSync(join(tmpdir(), "browser-install-"));
    planted.push(root);
    const tried = join(root, "tried");
    const run = install("10", `[ -f ${tried} ] || { touch ${tried}; exit 3; }`);
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("try 1 failed with exit 3");
    expect(run.stdout).not.toContain("::error::");
  });

  test("a browser install that passes is tried once", () => {
    const root = mkdtempSync(join(tmpdir(), "browser-install-"));
    planted.push(root);
    const count = join(root, "count");
    const run = install("10", `echo x >> ${count}`);
    expect(run.status).toBe(0);
    expect(readFileSync(count, "utf8")).toBe("x\n");
  });
  test("the apt-sources step sets aside every source but Ubuntu's own archive", () => {
    const root = mkdtempSync(join(tmpdir(), "apt-sources-"));
    planted.push(root);
    const lists = join(root, "sources.list.d");
    const aside = join(root, "aside");
    mkdirSync(lists);
    writeFileSync(
      join(lists, "ubuntu.sources"),
      "# See http://help.ubuntu.com/community/UpgradeNotes\nTypes: deb\nURIs: http://azure.archive.ubuntu.com/ubuntu/\nSuites: resolute\n",
    );
    // GitHub's runner image names its mirrors in a list outside sources.list.d (the failed job's
    // log reads "Get:1 file:/etc/apt/apt-mirrors.txt Mirrorlist").
    writeFileSync(
      join(lists, "ubuntu-mirrors.sources"),
      "Types: deb\nURIs: mirror+file:/etc/apt/apt-mirrors.txt\nSuites: resolute resolute-updates\n",
    );
    writeFileSync(
      join(lists, "microsoft-prod.list"),
      "deb [arch=amd64] https://packages.microsoft.com/ubuntu/26.04/prod resolute main\n",
    );
    writeFileSync(
      join(lists, "docker.list"),
      "deb https://download.docker.com/linux/ubuntu resolute stable\n",
    );
    const conf = join(root, "apt.conf.d");
    mkdirSync(conf);
    const run = spawnSync(
      "sh",
      [join(ROOT, "scripts/ci-apt-sources.sh"), lists, aside, conf],
      { encoding: "utf8" },
    );
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    expect(readdirSync(lists).sort()).toEqual([
      "ubuntu-mirrors.sources",
      "ubuntu.sources",
    ]);
    expect(readdirSync(aside).sort()).toEqual(["docker.list", "microsoft-prod.list"]);
  });

  test("apt waits for its lock, so a second install try isn't failed by the first's apt (#670)", () => {
    // The first try's apt-get runs as root under sudo, so the stop at the try's limit can't reach
    // it, and it may still hold dpkg's lock as the second try starts (PR #669's run).
    const root = mkdtempSync(join(tmpdir(), "apt-lock-"));
    planted.push(root);
    const lists = join(root, "sources.list.d");
    const aside = join(root, "aside");
    const conf = join(root, "apt.conf.d");
    for (const dir of [lists, aside, conf]) mkdirSync(dir);
    const run = spawnSync(
      "sh",
      [join(ROOT, "scripts/ci-apt-sources.sh"), lists, aside, conf],
      { encoding: "utf8" },
    );
    expect(run.status).toBe(0);
    const files = readdirSync(conf);
    expect(files).toHaveLength(1);
    expect(readFileSync(join(conf, files[0] ?? ""), "utf8")).toContain(
      'DPkg::Lock::Timeout "60";',
    );
  });
});

/**
 * Ticket 508: the Host's install and each update build with `scripts/cli.ts`'s `build()`. The
 * Host never runs OSV-Scanner (only a development checkout's `pnpm ci:local` does), so it keeps
 * none, and a refused download can't fail an update (principle 10: light on the host).
 */
describe("the Host's build", () => {
  test("bootstraps without OSV-Scanner", () => {
    const cli = readFileSync(join(ROOT, "scripts/cli.ts"), "utf8");
    const build = cli.slice(cli.indexOf("function build("));
    const bootstrap = build
      .split("\n")
      .find((line) => line.includes("scripts/bootstrap.sh"));
    expect(bootstrap).toContain('"--no-osv-scanner"');
  });
});
