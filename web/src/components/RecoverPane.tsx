import { ArrowLeft, BookOpen, GitBranch } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
} from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  ChangedFile,
  RecoveredConversation,
  RecoverView,
  UnsavedWork,
} from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { ago } from "../ago";
import { api, type Idea } from "../api";
import { conversationEndLabel } from "../ending";
import { useSpinnerDue } from "../hooks";
import { FROM_RECOVER } from "../ideaSheetPlace";
import { navigate, type Route, routePath } from "../route";
import { AppSheetBody } from "./AppSheet";
import { Callout } from "./Callout";
import { HostButton } from "./HostWait";
import { ListRow, ListRowTitle } from "./ListRow";

/**
 * Recover, in the Idea's sheet in place of its details (ticket 152, ADR 0026): every
 * conversation the Idea had, any of which it carries on in, in a new Session at its Stage, and the
 * Workspace folder's unsaved work, which Save to a branch keeps on a rescue branch without
 * touching the folder.
 */
export function RecoverPane({ idea, onBack }: { idea: Idea; onBack: () => void }) {
  const [attempt, setAttempt] = useState(0);
  return (
    <>
      <SheetHeader className="flex-row items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="-ml-2 size-9 pointer-coarse:size-11"
          aria-label="Back to the Idea"
          onClick={onBack}
        >
          <ArrowLeft />
        </Button>
        <div className="grid min-w-0 gap-1">
          <SheetTitle>Recover</SheetTitle>
          <SheetDescription className="truncate">{idea.title}</SheetDescription>
        </div>
      </SheetHeader>
      <AppSheetBody>
        {/* Retry reads again from scratch: a new key is a new read. */}
        <RecoverRead key={attempt} idea={idea} onRetry={() => setAttempt((n) => n + 1)} />
      </AppSheetBody>
    </>
  );
}

function RecoverRead({ idea, onRetry }: { idea: Idea; onRetry: () => void }) {
  const ideaId = idea.id;
  const [read, setRead] = useState<RecoverView | "failed" | undefined>();
  useEffect(() => {
    let current = true;
    api
      .recover(ideaId)
      .then((found) => current && setRead(found))
      .catch(() => current && setRead("failed"));
    return () => {
      current = false;
    };
  }, [ideaId]);

  if (read === undefined) return <Reading />;
  if (read === "failed") {
    return (
      <Alert variant="destructive" role="status">
        <AlertTitle>Couldn't read what there is to recover</AlertTitle>
        <AlertDescription>
          <p>k-factory couldn't read the Idea's conversations or its folder.</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <>
      <Conversations conversations={read.conversations} idea={idea} />
      <Separator />
      <UnsavedWorkSection changes={read.changes} ideaId={ideaId} />
    </>
  );
}

/**
 * The two sections' shape while Recover reads, kept from the start so nothing shifts, and shown
 * only after a second: a quick read shows nothing (design language 3.3).
 */
function Reading() {
  const slow = useSpinnerDue(true);
  return (
    <div
      className={slow ? "grid gap-3" : "invisible grid gap-3"}
      role="status"
      aria-label="Reading the Idea's conversations and folder"
    >
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="mt-2 h-5 w-32" />
      <Skeleton className="h-14 w-full" />
    </div>
  );
}

const TRANSCRIPT_WORDS: Record<RecoveredConversation["transcript"], string> = {
  "on-disk": "",
  missing: "Transcript missing",
  unknown: "Transcript not known",
};

/**
 * The Idea's conversations, newest first: going into one of many that can grow, so each is a row
 * that opens it, read only, with the one Carry on at its foot (ADR 0047, ticket 267). Each row
 * says enough to tell it apart: its Stage, model, when, how it ended and the start of its last
 * reply.
 */
function Conversations({
  conversations,
  idea,
}: {
  conversations: RecoveredConversation[];
  idea: Idea;
}) {
  return (
    <section className="grid gap-2" aria-label="Conversations">
      <h2 className="font-medium">Conversations</h2>
      {conversations.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          None yet: the Idea hasn't had a Session.
        </p>
      ) : (
        <>
          <p className="text-muted-foreground text-sm">
            Newest first. Open one to read it, and carry on in it from there, in a new
            Session at the Idea's Stage.
          </p>
          <ItemGroup>
            {conversations.map((conversation) => (
              <ConversationRow
                key={conversation.conversationId}
                conversation={conversation}
                to={{
                  page: "conversation",
                  workspaceId: idea.workspaceId,
                  ideaId: idea.id,
                  conversationId: conversation.conversationId,
                }}
              />
            ))}
          </ItemGroup>
        </>
      )}
    </section>
  );
}

function ConversationRow({
  conversation,
  to,
}: {
  conversation: RecoveredConversation;
  to: Route;
}) {
  const missing = TRANSCRIPT_WORDS[conversation.transcript];
  const ended = conversationEndLabel(conversation.ended);
  return (
    // A list item holding a link, so the row reads as one and opens as one: an Item drawn as the
    // link, inset by the hover's own padding so its words line up with the heading.
    <ListRow className="py-0">
      <Item
        asChild
        size="sm"
        className="-mx-2 min-w-0 flex-1 flex-nowrap gap-2 px-2 py-1"
      >
        <a
          href={routePath(to)}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0)
              return;
            event.preventDefault();
            navigate(to, FROM_RECOVER);
          }}
        >
          <ItemContent className="min-w-0">
            <ListRowTitle className="block truncate">
              {conversation.stage || "A removed Stage"} · {conversation.model}
            </ListRowTitle>
            <span className="flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
              <time
                dateTime={new Date(conversation.seenAt).toISOString()}
                title={new Date(conversation.seenAt).toLocaleString()}
              >
                {ago(conversation.seenAt, Date.now())}
              </time>
              <Badge variant={conversation.ended === null ? "secondary" : "outline"}>
                {ended}
              </Badge>
              {missing ? (
                <Badge
                  variant="outline"
                  className={
                    conversation.transcript === "missing"
                      ? "border-status-attention text-status-attention"
                      : undefined
                  }
                >
                  {missing}
                </Badge>
              ) : null}
            </span>
            {conversation.lastReply ? (
              <ItemDescription className="line-clamp-2 text-sm">
                {conversation.lastReply}
              </ItemDescription>
            ) : null}
          </ItemContent>
          <ItemActions>
            {/* It opens in the Reading view's layout (design language 1.7). */}
            <BookOpen className="size-4 text-muted-foreground" aria-hidden />
          </ItemActions>
        </a>
      </Item>
    </ListRow>
  );
}

const STATUS_WORDS: Record<ChangedFile["status"], string> = {
  modified: "Changed",
  new: "New",
  deleted: "Deleted",
};

function UnsavedWorkSection({
  changes,
  ideaId,
}: {
  changes: UnsavedWork;
  ideaId: string;
}) {
  const saving = useAction();
  const [branch, setBranch] = useState<string>();
  return (
    <section className="grid gap-2" aria-label="Unsaved work">
      <h2 className="font-medium">Unsaved work</h2>
      {"error" in changes ? (
        <p className="text-muted-foreground text-sm">{changes.error}.</p>
      ) : changes.files.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Nothing to save: the folder has no uncommitted changes.
        </p>
      ) : (
        <>
          <p className="text-muted-foreground text-sm">
            What the Workspace folder hasn't committed. Save to a branch keeps all of it
            on a new rescue branch and leaves the folder as it is.
          </p>
          <ItemGroup>
            {changes.files.map((file) => (
              <ListRow key={file.path}>
                <ItemContent className="min-w-0">
                  <ListRowTitle className="block truncate font-mono text-sm">
                    {file.path}
                  </ListRowTitle>
                </ItemContent>
                <ItemActions>
                  <Badge variant="outline">{STATUS_WORDS[file.status]}</Badge>
                </ItemActions>
              </ListRow>
            ))}
          </ItemGroup>
          {branch ? (
            <p role="status" className="flex items-start gap-2 text-sm">
              <GitBranch className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                Saved to <span className="break-all font-mono">{branch}</span>. The folder
                is as it was.
              </span>
            </p>
          ) : (
            <Callout error={saving.error}>
              <HostButton
                className="w-full"
                disabled={saving.busy}
                onClick={() =>
                  void saving.run(async () =>
                    setBranch((await api.saveToBranch(ideaId)).branch),
                  )
                }
              >
                <GitBranch /> Save to a branch
              </HostButton>
            </Callout>
          )}
        </>
      )}
    </section>
  );
}
