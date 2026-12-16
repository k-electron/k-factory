import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { markdownPieces, renderMarkdown } from "../markdown";
import { CopyButton } from "./CopyButton";

/** Rendered, sanitised Markdown (`markdown.ts`), in the Reading view's type styles. */
function Html({ text }: { text: string }) {
  const html = useMemo(() => renderMarkdown(text), [text]);
  return (
    <div
      className="markdown"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: DOMPurify sanitised it, with raw HTML off.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Markdown text, with a Copy in the corner of each top-level code block (ticket 681). The
 * block keeps room for it: its code stops short of the corner, and on a coarse pointer it is
 * tall enough for the 44 px Button.
 */
export function Markdown({ text, className }: { text: string; className?: string }) {
  const pieces = useMemo(() => markdownPieces(text), [text]);
  return (
    <div className={cn("markdown min-w-0 break-words", className)}>
      {pieces.map((piece, index) =>
        piece.kind === "markdown" ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one text, in order.
          <Html key={index} text={piece.text} />
        ) : (
          <CodeBlock
            // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one text, in order.
            key={index}
            code={piece.code}
          >
            <Html text={piece.text} />
          </CodeBlock>
        ),
      )}
    </div>
  );
}

/** A code block with its Copy in the top right corner. */
export function CodeBlock({
  code,
  children,
}: {
  code: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative [&_pre]:pr-11 pointer-coarse:[&_pre]:min-h-12 pointer-coarse:[&_pre]:pr-13">
      {children}
      <CopyButton
        text={code}
        label="Copy code"
        side="left"
        className="absolute top-0 right-0"
      />
    </div>
  );
}
