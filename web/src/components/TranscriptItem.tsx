import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type {
  TranscriptItem,
  TranscriptToolInput,
  TranscriptToolItem,
} from "../../../src/shared/transcript.ts";
import { tellFoldToggled } from "../useReadersPlace";
import { CodeBlock } from "./CodeBlock";
import { CopyButton } from "./CopyButton";
import { Markdown } from "./Markdown";

/**
 * A block folded to one line, which a tap opens and folds again. The line tells the Reading
 * view as it is tapped, so it stays under the thumb and the fold grows and shrinks downwards,
 * near the end too (ticket 236). A 44 px row on a coarse pointer.
 */
function Folded({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <Collapsible className="rounded-md border text-xs">
      <CollapsibleTrigger
        onClick={(event) => tellFoldToggled(event.currentTarget)}
        className="flex min-h-9 w-full items-center gap-1 px-2 text-left text-muted-foreground hover:text-foreground pointer-coarse:min-h-11 [&[data-state=open]>svg]:rotate-90"
      >
        <ChevronRight className="size-3.5 shrink-0 transition-transform" aria-hidden />
        <span className="truncate">{summary}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="px-2 pb-2">
        {/* What opens fades in at `open`, by opacity alone, as the fold grows downwards (ticket
            192). It mounts as the fold opens, so the fade runs each time. */}
        <div className="flex flex-col gap-2 animate-in fade-in-0 duration-(--motion-open-duration) ease-(--motion-open-easing)">
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Text shown as it is, in the code font, wrapped, with its Copy (ticket 681). */
function Code({ children }: { children: string }) {
  return (
    <CodeBlock code={children}>
      <pre className="code-block">{children}</pre>
    </CodeBlock>
  );
}

/** An entry as it was in the file: indented when it is JSON, else as it was. */
function rawText(json: string): string {
  try {
    return JSON.stringify(JSON.parse(json), null, 2);
  } catch {
    return json;
  }
}

function ToolInput({ input }: { input: TranscriptToolInput }) {
  switch (input.form) {
    case "command":
      return <Code>{input.command}</Code>;
    case "edit":
      return (
        <>
          <p className="font-mono text-code">{input.path}</p>
          {input.before ? <Code>{input.before}</Code> : null}
          <Code>{input.after}</Code>
        </>
      );
    case "json":
      return <Code>{input.json}</Code>;
  }
}

function Tool({ item }: { item: TranscriptToolItem }) {
  const { result } = item;
  return (
    <>
      <ToolInput input={item.input} />
      {result ? (
        <>
          <p className={result.isError ? "text-status-danger" : "text-muted-foreground"}>
            {result.isError ? "Failed" : "Result"}
          </p>
          <Code>{result.text}</Code>
          {result.truncated ? (
            <p className="text-muted-foreground">Cut here: the result is longer.</p>
          ) : null}
        </>
      ) : (
        <p className="text-muted-foreground">No result yet</p>
      )}
    </>
  );
}

/**
 * One item of a turn: the Owner's message and Claude's replies in full; thinking, tool calls
 * and anything unrecognised folded to one line (ticket 141).
 */
export function TranscriptItemView({ item }: { item: TranscriptItem }) {
  switch (item.kind) {
    case "prompt":
      return (
        // A bubble on the right, as in a messaging app, tinted with the accent (ticket 237),
        // with its Copy beside it at its foot, so a turn grows no taller (ticket 681).
        <div className="flex max-w-[85%] items-end gap-1 self-end">
          <CopyButton text={item.text} label="Copy message" />
          <Markdown
            text={item.text}
            className="owner-message min-w-0 rounded-lg px-3 py-2"
          />
        </div>
      );
    case "reply":
      return (
        <div className="flex flex-col items-start">
          <Markdown text={item.text} className="w-full" />
          <CopyButton text={item.text} label="Copy reply" />
        </div>
      );
    case "thinking":
      return (
        <Folded summary="Thinking">
          <p className="whitespace-pre-wrap break-words">{item.text}</p>
        </Folded>
      );
    case "tool":
      return (
        <Folded
          summary={
            <>
              <span className="font-medium text-foreground">{item.name}</span>{" "}
              <span className="font-mono text-code">{item.summary}</span>
            </>
          }
        >
          <Tool item={item} />
        </Folded>
      );
    case "raw":
      return (
        <Folded summary="Unrecognised entry">
          {/* An entry k-factory doesn't know is shown, not offered to copy (ticket 681). */}
          <pre className="code-block">{rawText(item.json)}</pre>
        </Folded>
      );
  }
}
