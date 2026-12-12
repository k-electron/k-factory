import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type Placeholders, privateText } from "./public-text.ts";
import { ROOT, trackedFiles } from "./sources.ts";

/**
 * Ticket 295: the repo is public, so no tracked file may name a real email, tailnet host or
 * personal path. Adding a placeholder here is a reviewed change. docs/retros/ is scanned
 * too: a hit there is redacted to a placeholder, the only edit a retro gets.
 */
const ALLOWED: Placeholders = {
  emailDomains: [
    "example.com",
    "example.org",
    "example.invalid",
    "users.noreply.github.com",
  ],
  emails: ["noreply@github.com", "noreply@anthropic.com"],
  tailnetNames: ["<your-host>.<tailnet>.ts.net", "<host>.<tailnet>.ts.net"],
  tailnetSuffix: ".example.ts.net",
  homeNames: ["owner", "owner-old", "<you>", "<name>"],
};

/**
 * Private-looking strings for the planted cases, put together at run time so this file
 * doesn't hold them.
 */
const at = "@";
const PRIVATE = {
  email: `kim${at}acme.test`,
  tailnet: ["mini", "tail1234", "ts", "net"].join("."),
  mac: ["", "Users", "kim", "code"].join("/"),
  linux: ["", "home", "kim"].join("/"),
};

const scan = (text: string, file = "docs/setup.md") => privateText(file, text, ALLOWED);

describe("tracked text names nothing private", () => {
  it("passes on every tracked text file as it is", () => {
    const tracked = trackedFiles();
    const problems = tracked.flatMap((file) => {
      const bytes = readFileSync(join(ROOT, file));
      return bytes.includes(0) ? [] : privateText(file, bytes.toString("utf8"), ALLOWED);
    });
    expect(problems).toEqual([]);
  });

  it("passes placeholders", () => {
    const text = [
      "Sign in as owner@example.com, dev@example.org or owner@example.invalid.",
      "Commits by 12+someone@users.noreply.github.com and noreply@anthropic.com.",
      "Open https://<your-host>.<tailnet>.ts.net, <host>.<tailnet>.ts.net or mini.example.ts.net.",
      "Folders under /Users/owner/code, /home/owner and /Users/<you>.",
    ].join("\n");
    expect(scan(text)).toEqual([]);
  });

  it("passes a placeholder path that ends a sentence or a clause", () => {
    const text =
      "Clone it under /Users/owner. Then /home/owner, /Users/<you>; and /home/owner:\n";
    expect(scan(text)).toEqual([]);
  });

  it("fails a real-looking email, with its file and line", () => {
    const problems = scan(`# Setup\n\nSet the login to ${PRIVATE.email}.\n`);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^docs\/setup\.md:3 private email: kim@acme\.test — /);
  });

  it("fails a real-looking tailnet host", () => {
    const problems = scan(`Open https://${PRIVATE.tailnet}/ on the phone.`);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(
      /^docs\/setup\.md:1 private tailnet name: mini\.tail1234\.ts\.net — /,
    );
  });

  it("fails a personal path on a Mac or on Linux", () => {
    const problems = scan(`cd ${PRIVATE.mac}\nls ${PRIVATE.linux}/notes`);
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^docs\/setup\.md:1 personal path: \/Users\/kim — /);
    expect(problems[1]).toMatch(/^docs\/setup\.md:2 personal path: \/home\/kim — /);
  });

  it("tells a retro's hit to be redacted, the only edit a retro gets", () => {
    const problems = scan(`Asked by ${PRIVATE.email}.`, "docs/retros/295-docs-checks.md");
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/redact/);
  });
});
