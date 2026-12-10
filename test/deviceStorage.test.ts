// @vitest-environment jsdom
/// <reference lib="dom" />
import { beforeEach, describe, expect, it } from "vitest";
import { deviceValue } from "../web/src/deviceStorage.ts";

/**
 * What a Device keeps for its own convenience in browser storage (design language 3.9): under
 * a `k-factory.` key, with the version of its format beside it, and only up to a size.
 */

beforeEach(() => localStorage.clear());

/** A made-up list of names, version 2, stored before versions as a bare comma-separated list. */
const names = (maxChars?: number) =>
  deviceValue<readonly string[]>({
    name: "made-up-names",
    version: 2,
    empty: [],
    read: (value) =>
      Array.isArray(value) && value.every((v) => typeof v === "string")
        ? value
        : undefined,
    readUnversioned: (stored) => stored.split(","),
    write: (value) => (value.length === 0 ? undefined : value),
    maxChars,
  });

describe("a Device value", () => {
  it("is kept under a k-factory key with its version", () => {
    names().set(["a", "b"]);
    expect(localStorage.getItem("k-factory.made-up-names")).toBe(
      '{"v":2,"value":["a","b"]}',
    );
  });

  it("reads back what it kept after a reload", () => {
    names().set(["a", "b"]);
    expect(names().get()).toEqual(["a", "b"]);
  });

  it("reads what was kept before values had a version, so earlier choices carry over", () => {
    localStorage.setItem("k-factory.made-up-names", "a,b");
    expect(names().get()).toEqual(["a", "b"]);
  });

  it("reads a value of another version, or not the app's, as empty", () => {
    localStorage.setItem("k-factory.made-up-names", '{"v":3,"value":["a"]}');
    expect(names().get()).toEqual([]);
    localStorage.setItem("k-factory.made-up-names", '{"v":2,"value":42}');
    expect(names().get()).toEqual([]);
  });

  it("removes its key when there is nothing to keep", () => {
    const value = names();
    value.set(["a"]);
    value.set([]);
    expect(localStorage.getItem("k-factory.made-up-names")).toBeNull();
  });

  it("isn't kept past its size, and what was kept before goes, but the page still holds it", () => {
    const value = names(40);
    value.set(["short"]);
    value.set(["far too long to keep on this Device"]);
    expect(localStorage.getItem("k-factory.made-up-names")).toBeNull();
    expect(value.get()).toEqual(["far too long to keep on this Device"]);
  });
});
