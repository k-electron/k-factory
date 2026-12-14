import { describe, expect, it } from "vitest";
import { issueLink, issuesPage } from "../src/shared/issue-link.ts";

/**
 * Ticket 256: an Idea's Issue opens on GitHub from its sheet. Its address comes from what the
 * Issue field holds and where the Workspace's Issues are, as the board last read them.
 */
const ISSUES = "https://github.com/example/project/issues";

describe("an Issue's link", () => {
  it("puts #41 on the Workspace's Issues page", () => {
    expect(issueLink("#41", ISSUES)).toEqual({
      name: "#41",
      href: "https://github.com/example/project/issues/41",
    });
  });

  it("takes owner/repo#7 to that repo on the same GitHub", () => {
    expect(issueLink("other/tools#7", ISSUES)).toEqual({
      name: "other/tools#7",
      href: "https://github.com/other/tools/issues/7",
    });
  });

  it("keeps a link to an Issue as it is, named by its number", () => {
    expect(issueLink(" https://github.com/example/project/issues/12 ", "")).toEqual({
      name: "#12",
      href: "https://github.com/example/project/issues/12",
    });
  });

  it("has none for no Issue, a number before the Issues page is known, or other words", () => {
    expect(issueLink("", ISSUES)).toBeUndefined();
    expect(issueLink("#41", "")).toBeUndefined();
    expect(issueLink("dark mode", ISSUES)).toBeUndefined();
    expect(issueLink("javascript:alert(1)", ISSUES)).toBeUndefined();
  });
});

describe("the Issues page", () => {
  it("is an Issue's address without its number", () => {
    expect(issuesPage("https://github.com/example/project/issues/41")).toBe(ISSUES);
  });

  it("is unknown from an address that isn't an Issue's", () => {
    expect(issuesPage("https://github.com/example/project/pull/41")).toBeUndefined();
  });
});
