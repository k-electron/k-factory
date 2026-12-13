import { describe, expect, test } from "vitest";
import {
  installBrowser,
  missingPackages,
  type Ran,
} from "../scripts/browser-install-lib.ts";

/**
 * Issue 489 and ticket 391: a CI browser job installs its Playwright browser and the system
 * packages it needs without failing when one of the runner image's third-party apt sources is
 * down. Commands run through a stand-in, so each answer apt or Playwright can give is shown here.
 */

const MISSING = [
  "Missing system dependencies (3):",
  "  libwoff1",
  "  gstreamer1.0-libav",
  "  libgtk-4-1",
  "",
].join("\n");

/** Runs nothing: answers each command from `answers` by its first words, and records it. */
function standIn(answers: Record<string, Ran>) {
  const ran: string[] = [];
  const warnings: string[] = [];
  const run = (command: string, args: string[]): Ran => {
    const line = [command, ...args].join(" ");
    ran.push(line);
    const key = Object.keys(answers).find((start) => line.startsWith(start));
    return key ? (answers[key] as Ran) : { status: 0, output: "" };
  };
  return { ran, warnings, run, warn: (line: string) => warnings.push(line) };
}

const DRY_RUN = "pnpm exec playwright install-deps --dry-run";

describe("installing a browser on a CI runner (issue 489)", () => {
  test("Playwright's dry run names the missing packages, none, or can't say", () => {
    expect(missingPackages(MISSING)).toEqual([
      "gstreamer1.0-libav",
      "libgtk-4-1",
      "libwoff1",
    ]);
    expect(missingPackages("All system dependencies are installed.\n")).toEqual([]);
    expect(
      missingPackages(
        "Failed to install browser dependencies\nError: 'apt-get install -s' exited with code 100",
      ),
    ).toBeNull();
  });

  test("it refreshes apt, installs only the missing packages, then the browser", () => {
    const { ran, warnings, run, warn } = standIn({
      [DRY_RUN]: { status: 1, output: MISSING },
    });
    installBrowser("webkit", run, warn);
    expect(ran).toEqual([
      "sudo apt-get update",
      `${DRY_RUN} webkit`,
      "sudo apt-get install -y --no-install-recommends gstreamer1.0-libav libgtk-4-1 libwoff1",
      "pnpm exec playwright install webkit",
    ]);
    expect(warnings).toEqual([]);
  });

  test("a source that fails apt's refresh is a warning, not a failed job", () => {
    const { ran, warnings, run, warn } = standIn({
      "sudo apt-get update": {
        status: 100,
        output:
          "E: The repository 'https://packages.example/repos/x noble InRelease' is no longer signed.",
      },
      [DRY_RUN]: { status: 1, output: MISSING },
    });
    installBrowser("webkit", run, warn);
    expect(ran.at(-1)).toBe("pnpm exec playwright install webkit");
    expect(warnings).toEqual([
      "apt-get update failed, likely a third-party source on the runner image (issue 489); going on with the lists it did refresh",
    ]);
  });

  test("Chromium is its headless shell, and nothing missing installs no package", () => {
    const { ran, run, warn } = standIn({
      [DRY_RUN]: { status: 0, output: "All system dependencies are installed.\n" },
    });
    installBrowser("chromium", run, warn);
    expect(ran).toEqual([
      "sudo apt-get update",
      `${DRY_RUN} chromium`,
      "pnpm exec playwright install chromium --only-shell",
    ]);
  });

  test("a package apt can't install, a dry run it can't read, or a failed download fails", () => {
    const install = (answers: Record<string, Ran>) => {
      const { run, warn } = standIn({
        [DRY_RUN]: { status: 1, output: MISSING },
        ...answers,
      });
      return () => installBrowser("webkit", run, warn);
    };
    expect(
      install({
        "sudo apt-get install": {
          status: 100,
          output: "E: Unable to locate package libwoff1",
        },
      }),
    ).toThrow(
      "apt-get couldn't install webkit's system packages: E: Unable to locate package libwoff1",
    );
    expect(
      install({ [DRY_RUN]: { status: 1, output: "Error: something else" } }),
    ).toThrow(
      "Playwright couldn't say which system packages webkit needs: Error: something else",
    );
    expect(
      install({
        "pnpm exec playwright install webkit": { status: 1, output: "Download failure" },
      }),
    ).toThrow("Playwright couldn't install webkit: Download failure");
  });
});
