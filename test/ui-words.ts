import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { parseAst } from "vite";
import { WEB } from "./sources.ts";

/**
 * The words the glossary avoids, each with the words it uses instead (ticket 184). Only prose
 * is checked: a string of two or more words, so a route name like `terminal` passes. "Terminal
 * view", with its capital, is the view's name and passes too.
 */
export const AVOIDED: { word: RegExp; use: string }[] = [
  { word: /\brestart(s|ed|ing)?\b/i, use: "Carry on" },
  { word: /\bended\b/i, use: "Exited, Stopped or Closed" },
  { word: /\bMac\b/, use: "the Host" },
  { word: /\bterminals?\b/, use: "the Session, or the Terminal view" },
];

/**
 * Words where "terminal" names the Terminal view, as the Storyboards design them: Answer in
 * terminal and its lines (Storyboards 3 and 4). Each is a call the Storyboards made, not drift.
 */
export const DESIGNED: readonly string[] = [
  "Answer in terminal",
  "Claude Code is asking something in the terminal.",
  "Answer Claude Code in the terminal first.",
];

/** Attributes and calls whose strings are class names or selectors, not words the Owner reads. */
const NOT_WORDS = new Set(["className", "cn", "cva", "clsx", "querySelector", "closest"]);

type Node = { type: string; start: number; [key: string]: unknown };

const isNode = (value: unknown): value is Node =>
  typeof value === "object" && value !== null && typeof (value as Node).type === "string";

/** The attribute or call a string sits in, or what makes it no words at all. */
function owner(chain: Node[]): string | null {
  for (const node of [...chain].reverse()) {
    if (node.type === "JSXAttribute") return String((node.name as Node).name);
    if (node.type === "CallExpression") {
      const callee = node.callee as Node;
      if (callee.type === "Identifier") return String(callee.name);
      if (callee.type === "MemberExpression")
        return String((callee.property as Node).name);
    }
    if (/^Import|^Export(All|Named)|^TS/.test(node.type)) return "code";
    if (/Statement$|Declaration$/.test(node.type)) return null;
  }
  return null;
}

/** The prose in one source file: JSX text and string literals of two or more words. */
export function prose(source: string): { text: string; line: number }[] {
  const found: { text: string; line: number }[] = [];
  const lineOf = (at: number) => source.slice(0, at).split("\n").length;
  const add = (node: Node, text: string, chain: Node[]) => {
    const words = text.trim();
    if (!/\S\s+\S/.test(words)) return;
    const by = owner(chain);
    if (by === "code" || (by !== null && NOT_WORDS.has(by))) return;
    found.push({ text: words.replace(/\s+/g, " "), line: lineOf(node.start) });
  };
  const visit = (node: Node, chain: Node[]) => {
    if (node.type === "JSXText") add(node, String(node.value), chain);
    else if (node.type === "Literal" && typeof node.value === "string")
      add(node, node.value, chain);
    else if (node.type === "TemplateLiteral")
      add(
        node,
        (node.quasis as Node[])
          .map((quasi) => (quasi.value as { cooked: string }).cooked)
          .join("…"),
        chain,
      );
    for (const value of Object.values(node))
      for (const child of Array.isArray(value) ? value : [value])
        if (isNode(child)) visit(child, [...chain, node]);
  };
  visit(parseAst(source, { lang: "tsx" }) as unknown as Node, []);
  return found;
}

/** Each avoided word in `files`' prose, as "file:line: word in "text" (use …)". */
export function avoidedWords(files: string[]): string[] {
  return files.flatMap((file) =>
    prose(readFileSync(file, "utf8")).flatMap(({ text, line }) =>
      DESIGNED.includes(text)
        ? []
        : AVOIDED.flatMap(({ word, use }) => {
            const hit = word.exec(text);
            return hit
              ? [`${relative(WEB, file)}:${line}: ${hit[0]} in "${text}" (use ${use})`]
              : [];
          }),
    ),
  );
}
