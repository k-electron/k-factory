import { Fragment, useMemo } from "react";
import { cn } from "@/lib/utils";
import {
  type LinkDefinitions,
  linkDefinitions,
  markdownPieces,
  renderMarkdown,
} from "../markdown";
import { CodeBlock } from "./CodeBlock";

/** Rendered, sanitised Markdown (`markdown.ts`), in the Reading view's type styles. */
function Html({ text, definitions }: { text: string; definitions: LinkDefinitions }) {
  const html = useMemo(() => renderMarkdown(text, definitions), [text, definitions]);
  return (
    <div
      className="markdown"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: DOMPurify sanitised it, with raw HTML off.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** Markdown text, with a Copy under each top-level code block (ticket 681). */
export function Markdown({ text, className }: { text: string; className?: string }) {
  const pieces = useMemo(() => markdownPieces(text), [text]);
  const definitions = useMemo(() => linkDefinitions(text), [text]);
  return (
    <div className={cn("markdown min-w-0 break-words", className)}>
      {pieces.map((piece, index) => {
        const html = <Html text={piece.text} definitions={definitions} />;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one text, in order.
          <Fragment key={index}>
            {piece.kind === "code" ? (
              <CodeBlock code={piece.code}>{html}</CodeBlock>
            ) : (
              html
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
