import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { renderMarkdown } from "../markdown";

/** Markdown text, rendered and sanitised (`markdown.ts`), in the Reading view's type styles. */
export function Markdown({ text, className }: { text: string; className?: string }) {
  const html = useMemo(() => renderMarkdown(text), [text]);
  return (
    <div
      className={cn("markdown min-w-0 break-words", className)}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: DOMPurify sanitised it, with raw HTML off.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
