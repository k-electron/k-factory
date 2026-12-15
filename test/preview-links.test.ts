// @vitest-environment jsdom
/// <reference lib="dom" />
import { expect, test } from "vitest";
import { renderMarkdown } from "../web/src/markdown.ts";

/**
 * Ticket 654 (ADR 0064): an address on the Host's own loopback, as Claude Code prints a dev
 * server's, opens through k-factory's Preview; any other address opens as it is.
 */

function hrefOf(text: string): string | null {
  const holder = document.createElement("div");
  holder.innerHTML = renderMarkdown(text);
  return holder.querySelector("a")?.getAttribute("href") ?? null;
}

test.each([
  ["http://localhost:5173/", "/preview/5173/"],
  ["http://127.0.0.1:3000/admin?tab=2#top", "/preview/3000/admin?tab=2#top"],
  ["http://[::1]:8080/", "/preview/8080/"],
  ["http://0.0.0.0:4321/blog", "/preview/4321/blog"],
  ["https://localhost:5173/", "/preview/5173/"],
])("%s opens through the Preview", (address, preview) => {
  expect(hrefOf(`The dev server runs at ${address}`)).toBe(preview);
});

test("a loopback link opens in a new tab, as every Transcript link does", () => {
  const holder = document.createElement("div");
  holder.innerHTML = renderMarkdown("See http://localhost:5173/");
  expect(holder.querySelector("a")?.getAttribute("target")).toBe("_blank");
});

test.each([
  ["https://links.example.test/guide"],
  // No port: nothing on the Host's loopback k-factory can name.
  ["http://localhost/"],
])("%s opens as it is", (address) => {
  expect(hrefOf(address)).toBe(address);
});
