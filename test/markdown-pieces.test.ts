// @vitest-environment jsdom
/// <reference lib="dom" />
import { expect, test } from "vitest";
import { markdownPieces } from "../web/src/markdown.ts";

/** Ticket 681: a message or reply splits at its top-level code blocks, so each can be copied. */
test("a text splits at its top-level code blocks, each with its code", () => {
  expect(markdownPieces("Before.\n\n```ts\nconst answer = 42;\n```\n\nAfter.")).toEqual([
    { kind: "markdown", text: "Before." },
    { kind: "code", text: "```ts\nconst answer = 42;\n```", code: "const answer = 42;" },
    { kind: "markdown", text: "After." },
  ]);
});

test("a text with no code block is one piece", () => {
  expect(markdownPieces("Just words.")).toEqual([
    { kind: "markdown", text: "Just words." },
  ]);
});

test("a code block inside a list stays in its list", () => {
  const text = "- one\n\n  ```sh\n  ls\n  ```\n- two";
  expect(markdownPieces(text)).toEqual([{ kind: "markdown", text }]);
});
