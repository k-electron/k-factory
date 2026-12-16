import { describe, expect, test } from "vitest";
import { addressesIn, isLinkAddress } from "../web/src/links.ts";

/** Ticket 680: web addresses in a Session's terminal open in a new tab. */
describe("web addresses in a terminal's line (ticket 680)", () => {
  test("only http and https addresses are links", () => {
    expect(isLinkAddress("https://example.com/pr/7")).toBe(true);
    expect(isLinkAddress("http://localhost:5173/")).toBe(true);
    expect(isLinkAddress("ftp://example.com/file")).toBe(false);
    expect(isLinkAddress("javascript:alert(1)")).toBe(false);
    expect(isLinkAddress("not an address")).toBe(false);
  });

  test("finds each address with its columns, less trailing punctuation", () => {
    expect(addressesIn("docs at https://example.com/docs/start.")).toEqual([
      { address: "https://example.com/docs/start", start: 8, end: 38 },
    ]);
    expect(addressesIn("(see http://a.dev/x), then https://b.dev/y?q=1")).toEqual([
      { address: "http://a.dev/x", start: 5, end: 19 },
      { address: "https://b.dev/y?q=1", start: 27, end: 46 },
    ]);
  });

  test("a line with no address, or only a scheme, has none", () => {
    expect(addressesIn("nothing here")).toEqual([]);
    expect(addressesIn("https:// alone")).toEqual([]);
  });
});
