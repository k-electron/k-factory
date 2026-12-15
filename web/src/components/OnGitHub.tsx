import {
  CircleDot,
  ExternalLink,
  GitBranch,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  type LucideIcon,
} from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldDescription } from "@/components/ui/field";
import { ItemContent, ItemDescription, ItemGroup, ItemMedia } from "@/components/ui/item";
import { cn } from "@/lib/utils";
import type { PullChecks, PullRequest } from "../../../src/shared/api.ts";
import { issueLink } from "../../../src/shared/issue-link.ts";
import type { Idea } from "../api";
import { NOT_SYNCED_SHEET, unknownStageWords } from "../githubStatus";
import { ListRow, ListRowTitle } from "./ListRow";
import { SavedTextField } from "./SavedTextField";

/** The PR's state in words, and the icon GitHub draws for it. */
const PULL_STATES: Record<PullRequest["state"], { words: string; icon: LucideIcon }> = {
  open: { words: "Open", icon: GitPullRequest },
  merged: { words: "Merged", icon: GitMerge },
  closed: { words: "Closed", icon: GitPullRequestClosed },
};

/**
 * Where the Idea's work is on GitHub, under its Session row (tickets 456 and 256, Storyboard 5):
 * its Issue, then the branch and the PR that closes it, each an Item row that opens GitHub in a
 * new tab, or before a PR the branch of the Idea's own worktree as plain text (ticket 655) (going into one of a fixed few, design language 2.4), the PR's state in words. On one
 * `shade-band` ground, flat, so the rows read as one group inside the sheet (1.5). Relinking the
 * Issue is rare, so its field is one level down, behind Change (ticket 256); an Idea with no
 * Issue it can link says why and shows the field.
 */
export function OnGitHub({
  idea,
  issuesUrl,
  className,
  style,
}: {
  idea: Idea;
  /** Where the Workspace's Issues are on GitHub, as last read; "" until known. */
  issuesUrl: string;
  className?: string;
  style?: CSSProperties;
}) {
  const pull = idea.pullRequest;
  const state = pull ? PULL_STATES[pull.state] : undefined;
  const checks = pull?.checks ? pullChecksWords(pull.checks) : undefined;
  return (
    <section
      aria-label="On GitHub"
      className={cn("grid gap-1 rounded-[10px] bg-shade-band p-3", className)}
      style={style}
    >
      <h2 className="font-medium text-base tracking-title">On GitHub</h2>
      <IssueRow
        idea={idea}
        issuesUrl={issuesUrl}
        notes={hasIssueRowNotes(idea) ? <IssueNotes idea={idea} /> : undefined}
      />
      {pull && state ? (
        <ItemGroup>
          <LinkRow
            href={pull.branchUrl}
            label={`Branch ${pull.branch}`}
            icon={GitBranch}
            title={pull.branch}
          />
          <LinkRow
            href={pull.url}
            label={`PR #${pull.number}, ${[state.words, checks].filter(Boolean).join(", ").toLowerCase()}`}
            icon={state.icon}
            title={`PR #${pull.number}`}
            detail={checks}
            detailDanger={pull.checks?.state === "failing"}
            words={state.words}
          />
        </ItemGroup>
      ) : idea.branch ? (
        <ItemGroup>
          <BranchRow branch={idea.branch} />
        </ItemGroup>
      ) : null}
    </section>
  );
}

/** How the PR's checks stand on its newest commit, in words (ticket 657). */
export function pullChecksWords(checks: PullChecks): string {
  if (checks.state === "failing") {
    return `${checks.failing} ${checks.failing === 1 ? "check" : "checks"} failing`;
  }
  return checks.state === "running" ? "Checks running" : "Checks passing";
}

/**
 * The Idea's worktree's branch before a PR closes its Issue (ticket 655): plain text, since it
 * is on GitHub only once the Session's agent pushes it.
 */
function BranchRow({ branch }: { branch: string }) {
  return (
    <ListRow className="flex min-h-9 items-center gap-2 py-1 pointer-coarse:min-h-11">
      <ItemMedia>
        <GitBranch aria-hidden className="size-4 text-muted-foreground" />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ListRowTitle className="block truncate">Branch {branch}</ListRowTitle>
        <ItemDescription className="block truncate text-xs">
          In the Idea's own worktree
        </ItemDescription>
      </ItemContent>
    </ListRow>
  );
}

/** Whether the Idea's Issue has something to say under its row: how it stands with GitHub. */
function hasIssueRowNotes(idea: Idea): boolean {
  return Boolean(idea.unknownStage || idea.unsynced || idea.linkError);
}

/**
 * Whether the Issue's row says something the Owner should see where it leads (principle 17;
 * ticket 632): a note under it, or no Issue at all, whose row says why.
 */
export function issueRowSpeaks(idea: Idea): boolean {
  return hasIssueRowNotes(idea) || !idea.issue;
}

/** How the Idea's Issue stands with GitHub, under its row. */
function IssueNotes({ idea }: { idea: Idea }) {
  return (
    <>
      {idea.unknownStage && (
        <FieldDescription>{unknownStageWords(idea.unknownStage)}</FieldDescription>
      )}
      {idea.unsynced && <FieldDescription>{NOT_SYNCED_SHEET}</FieldDescription>}
      {idea.linkError && (
        <FieldDescription>
          {idea.linkError}. It tries again on the next sync.
        </FieldDescription>
      )}
    </>
  );
}

/**
 * The Idea's Issue: a row that opens it on GitHub, with Change to relink it in place, or, when
 * there is no Issue to link, the field and why. The field stays open until what was typed is
 * saved, so a failed save keeps it and says why at the field (design language 3.10).
 */
function IssueRow({
  idea,
  issuesUrl,
  notes,
}: {
  idea: Idea;
  issuesUrl: string;
  notes?: ReactNode;
}) {
  const link = issueLink(idea.issue, issuesUrl);
  const [changing, setChanging] = useState(false);
  const savedWhenOpened = useRef(idea.issue);
  // A new Issue saved closes the field onto its row.
  useEffect(() => {
    if (changing && idea.issue !== savedWhenOpened.current) setChanging(false);
  }, [changing, idea.issue]);
  // Change moves focus into the field it opens.
  useEffect(() => {
    if (changing) document.getElementById("idea-issue")?.focus();
  }, [changing]);
  const field = (
    <SavedTextField
      id="idea-issue"
      label="Issue"
      placeholder="Opened when the Idea is added"
      autoCapitalize="off"
      at={{ on: "idea", id: idea.id, field: "issue" }}
      saved={idea.issue}
      onLeftUnchanged={() => afterPress(() => setChanging(false))}
      notes={
        <>
          {idea.issueError && (
            <FieldDescription>No Issue was opened: {idea.issueError}</FieldDescription>
          )}
          {notes}
        </>
      }
    />
  );
  if (!link) return field;
  if (changing) return field;
  return (
    <ItemGroup>
      <LinkRow
        href={link.href}
        label={`Issue ${link.name}, ${idea.title}`}
        icon={CircleDot}
        title={`Issue ${link.name}`}
        detail={idea.title}
        action={
          <Button
            variant="ghost"
            size="sm"
            aria-label="Change the Issue"
            className="shrink-0 pointer-coarse:h-11"
            onClick={() => {
              savedWhenOpened.current = idea.issue;
              setChanging(true);
            }}
          >
            Change
          </Button>
        }
      />
      {notes ? (
        <div className="grid gap-1 text-muted-foreground text-sm">{notes}</div>
      ) : null}
    </ItemGroup>
  );
}

/** Whether a pointer is down on the page now. */
let pressing = false;
window.addEventListener("pointerdown", () => (pressing = true), true);
for (const end of ["pointerup", "pointercancel"] as const)
  window.addEventListener(end, () => (pressing = false), true);

/**
 * Runs `close` at once, or, when a press took the focus away, once that press is over: the
 * field it closes shrinks On GitHub, and the rows under it would move out from under the press
 * before its click landed. A timer after the release runs after that click.
 */
function afterPress(close: () => void): void {
  if (!pressing) {
    close();
    return;
  }
  const released = () => {
    window.removeEventListener("pointerup", released, true);
    window.removeEventListener("pointercancel", released, true);
    setTimeout(close, 0);
  };
  window.addEventListener("pointerup", released, true);
  window.addEventListener("pointercancel", released, true);
}

/** One row: the whole row is the link, a 44 px row on a coarse pointer, opening a new tab. */
function LinkRow({
  href,
  label,
  icon: Icon,
  title,
  detail,
  detailDanger,
  words,
  action,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  title: string;
  /** A second line under the title, such as the Issue's title. */
  detail?: string;
  /** Whether the second line says something is wrong, such as failing checks. */
  detailDanger?: boolean;
  words?: string;
  /** A control at the row's end, beside the link, such as the Issue's Change. */
  action?: ReactNode;
}) {
  return (
    <ListRow className="p-0">
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label={`${label}, on GitHub`}
        className={cn(
          "-ml-2 flex min-h-9 min-w-0 items-center gap-2 rounded-md px-2 py-1 hover:bg-accent pointer-coarse:min-h-11",
          action ? "flex-1" : "-mr-2 w-[calc(100%+1rem)]",
        )}
      >
        <ItemMedia>
          <Icon aria-hidden className="size-4 text-muted-foreground" />
        </ItemMedia>
        <ItemContent className="min-w-0">
          <ListRowTitle className="block truncate">{title}</ListRowTitle>
          {detail ? (
            <ItemDescription
              className={cn(
                "block truncate text-xs",
                detailDanger && "text-status-danger",
              )}
            >
              {detail}
            </ItemDescription>
          ) : null}
        </ItemContent>
        {words ? (
          <ItemDescription className="shrink-0 text-xs">{words}</ItemDescription>
        ) : null}
        <ExternalLink aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
      </a>
      {action}
    </ListRow>
  );
}
