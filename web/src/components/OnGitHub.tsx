import {
  ExternalLink,
  GitBranch,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";
import { ItemContent, ItemDescription, ItemGroup, ItemMedia } from "@/components/ui/item";
import { cn } from "@/lib/utils";
import type { PullRequest } from "../../../src/shared/api.ts";
import { ListRow, ListRowTitle } from "./ListRow";

/** The PR's state in words, and the icon GitHub draws for it. */
const PULL_STATES: Record<PullRequest["state"], { words: string; icon: LucideIcon }> = {
  open: { words: "Open", icon: GitPullRequest },
  merged: { words: "Merged", icon: GitMerge },
  closed: { words: "Closed", icon: GitPullRequestClosed },
};

/**
 * Where the Idea's work is on GitHub, under its Session row (ticket 456, Storyboard 5): the
 * branch and the PR that closes its Issue, each an Item row that opens GitHub in a new tab (going
 * into one of a fixed few, design language 2.4), the PR's state in words. On one `shade-band`
 * ground, flat, so the rows read as one group inside the sheet (1.5). The sheet shows none of it
 * until a PR closes the Issue.
 */
export function OnGitHub({
  pull,
  className,
  style,
}: {
  pull: PullRequest;
  className?: string;
  style?: CSSProperties;
}) {
  const state = PULL_STATES[pull.state];
  return (
    <section
      aria-label="On GitHub"
      className={cn("grid gap-1 rounded-[10px] bg-shade-band p-3", className)}
      style={style}
    >
      <h2 className="font-medium text-base tracking-title">On GitHub</h2>
      <ItemGroup>
        <LinkRow
          href={pull.branchUrl}
          label={`Branch ${pull.branch}`}
          icon={GitBranch}
          title={pull.branch}
        />
        <LinkRow
          href={pull.url}
          label={`PR #${pull.number}, ${state.words.toLowerCase()}`}
          icon={state.icon}
          title={`PR #${pull.number}`}
          words={state.words}
        />
      </ItemGroup>
    </section>
  );
}

/** One row: the whole row is the link, a 44 px row on a coarse pointer, opening a new tab. */
function LinkRow({
  href,
  label,
  icon: Icon,
  title,
  words,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  title: string;
  words?: string;
}) {
  return (
    <ListRow className="p-0">
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label={`${label}, on GitHub`}
        className="-mx-2 flex min-h-9 w-[calc(100%+1rem)] min-w-0 items-center gap-2 rounded-md px-2 py-1 hover:bg-accent pointer-coarse:min-h-11"
      >
        <ItemMedia>
          <Icon aria-hidden className="size-4 text-muted-foreground" />
        </ItemMedia>
        <ItemContent className="min-w-0">
          <ListRowTitle className="block truncate">{title}</ListRowTitle>
        </ItemContent>
        {words ? (
          <ItemDescription className="shrink-0 text-xs">{words}</ItemDescription>
        ) : null}
        <ExternalLink aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
      </a>
    </ListRow>
  );
}
