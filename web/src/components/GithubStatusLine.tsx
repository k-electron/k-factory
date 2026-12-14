import { CloudAlert, CloudCheck, HardDrive, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Idea, Workspace } from "../api";
import { githubStatus, notAppliedLine } from "../githubStatus";
import { FROM_BOARD } from "../ideaSheetPlace";
import { followLink, type Route, routePath } from "../route";

const ICONS = { read: CloudCheck, trouble: CloudAlert, local: HardDrive };

/**
 * The Workspace's line about GitHub: when it last read the Issues, or why it couldn't (#88).
 * While a board change wasn't applied, it names that instead, with the first such Idea's title
 * as a link to its sheet, in the attention colour (ticket 364, Storyboard 13): a change that
 * waits on the Owner outranks news of a read.
 */
export function GithubStatusLine({
  workspace,
  ideas,
  board,
}: {
  workspace: Workspace;
  /** The Workspace's Ideas. */
  ideas: readonly Idea[];
  /** The board, whose address the link puts the Idea's sheet over. */
  board: Extract<Route, { page: "workspace" }>;
}) {
  const overruled = notAppliedLine(ideas);
  const status = githubStatus(workspace, Date.now());
  const Icon = overruled ? TriangleAlert : ICONS[status.kind];
  return (
    <p
      role="status"
      aria-label="GitHub"
      className={cn(
        "flex shrink-0 items-center gap-1.5 border-b px-4 py-1 text-muted-foreground text-xs",
        (overruled || status.kind === "trouble") && "text-status-attention",
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {overruled ? (
        <OverruledWords
          words={overruled.words}
          idea={overruled.idea}
          sheet={{ ...board, ideaId: overruled.idea.id }}
        />
      ) : (
        <span className="min-w-0 truncate">{status.text}</span>
      )}
    </p>
  );
}

/**
 * The count of changes not applied, then the Idea's title as a link to its sheet. On a phone the
 * link is a thumb's 44 px target (design language 1.4) that reaches past the line's own height
 * instead of growing it, so the board doesn't move as the line comes and goes (1.6 rule 3).
 */
function OverruledWords({
  words,
  idea,
  sheet,
}: {
  words: string;
  idea: Idea;
  sheet: Route;
}) {
  return (
    <span className="flex min-w-0 items-center gap-1">
      {words}{" "}
      <Button
        asChild
        variant="link"
        className="relative h-auto min-w-0 p-0 text-inherit text-xs pointer-coarse:-my-3.5 pointer-coarse:h-11"
      >
        <a href={routePath(sheet)} onClick={followLink(sheet, FROM_BOARD)}>
          <span className="truncate underline underline-offset-2">{idea.title}</span>
        </a>
      </Button>
    </span>
  );
}
