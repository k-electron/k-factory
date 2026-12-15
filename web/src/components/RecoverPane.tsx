import { ArrowLeft, BookOpen, CircleAlert, GitBranch } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";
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
import { Skeleton } from "@/components/ui/skeleton";
import type {
  ChangedFile,
  RecoveredConversation,
  RecoverView,
} from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { timeWords } from "../ago";
import { api, type Idea } from "../api";
import { conversationEndLabel } from "../ending";
import { useSpinnerDue } from "../hooks";
import { FROM_RECOVER } from "../ideaSheetPlace";
import { followLink, type Route, routePath } from "../route";
import {
  AppSheetBody,
  AppSheetDescription,
  AppSheetHeader,
  AppSheetTitle,
} from "./AppSheet";
import { Callout } from "./Callout";
import { HostButton } from "./HostWait";
import { ListRow, ListRowTitle } from "./ListRow";

/**
 * Recover, in the Idea's sheet in place of its details (ticket 152, ADR 0026): every
 * conversation the Idea had, any of which it carries on in, in a new Session at its Stage, and the
 * Workspace folder's unsaved work, which Save to a branch keeps on a rescue branch without
 * touching the folder. Its header keeps the details' wash in the Idea's Flow colour, so it reads
 * as the same Idea's sheet (ticket 362).
 */
export function RecoverPane({
  idea,
  wash,
  onBack,
}: {
  idea: Idea;
  wash: CSSProperties;
  onBack: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  return (
    <>
      {/* The wash stands on a band, as the sheet's own header does (ticket 624). */}
      <AppSheetHeader
        className="decor-wash flex-row items-center gap-2 bg-shade-band"
        style={wash}
      >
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
          <AppSheetTitle>Recover</AppSheetTitle>
          <AppSheetDescription className="truncate">{idea.title}</AppSheetDescription>
        </div>
      </AppSheetHeader>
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
      <Alert variant="destructive" role="alert">
        <CircleAlert />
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
  const conversations = <Conversations conversations={read.conversations} idea={idea} />;
  // Unsaved work is what can be lost for good, so it leads when there is any; with none, it is
  // one line under the conversations (ticket 362).
  return "files" in read.changes && read.changes.files.length > 0 ? (
    <>
      <UnsavedWorkSection files={read.changes.files} ideaId={ideaId} />
      <Separator />
      {conversations}
    </>
  ) : (
    <>
      {conversations}
      <section aria-label="Unsaved work">
        <p className="text-muted-foreground text-sm">
          {"error" in read.changes
            ? `${read.changes.error}.`
            : "Nothing unsaved in the folder"}
        </p>
      </section>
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
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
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
      <h2 className="font-medium text-base tracking-title">Conversations</h2>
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
        <a href={routePath(to)} onClick={followLink(to, FROM_RECOVER)}>
          <ItemContent className="min-w-0">
            <ListRowTitle className="block truncate">
              {conversation.stage || "A removed Stage"} · {conversation.model}
            </ListRowTitle>
            <span className="flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
              <time
                dateTime={new Date(conversation.seenAt).toISOString()}
                title={new Date(conversation.seenAt).toLocaleString()}
              >
                {timeWords(conversation.seenAt, Date.now())}
              </time>
              <Badge variant={conversation.ended === null ? "secondary" : "outline"}>
                {ended}
              </Badge>
              {missing ? (
                <Badge
                  variant={
                    conversation.transcript === "missing" ? "attention" : "outline"
                  }
                >
                  {missing}
                </Badge>
              ) : null}
            </span>
            {conversation.lastReply ? (
              <ItemDescription className="text-pretty">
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

/**
 * The folder's unsaved work, leading the pane: the changed files in an inset well that scrolls
 * inside eight rows, so Save to a branch stays in the first screen however many there are.
 */
function UnsavedWorkSection({ files, ideaId }: { files: ChangedFile[]; ideaId: string }) {
  const saving = useAction();
  const [branch, setBranch] = useState<string>();
  return (
    <section className="grid gap-2" aria-label="Unsaved work">
      <h2 className="font-medium text-base tracking-title">Unsaved work</h2>
      <p className="text-muted-foreground text-sm">
        What the Workspace folder hasn't committed. Save to a branch keeps all of it on a
        new rescue branch and leaves the folder as it is.
      </p>
      <ul
        aria-label="Changed files"
        className="max-h-64 overflow-y-auto rounded-lg bg-shade-inset py-1"
      >
        {files.map((file) => (
          <li key={file.path} className="flex h-8 items-center gap-2 px-3">
            <span className="min-w-0 flex-1 truncate font-mono text-sm">{file.path}</span>
            <Badge variant="outline">{STATUS_WORDS[file.status]}</Badge>
          </li>
        ))}
      </ul>
      {branch ? (
        // It fades in at the Button's place and keeps its height, so nothing under it moves.
        <p
          role="status"
          className="flex min-h-9 animate-in fade-in-0 items-center gap-2 text-sm duration-(--motion-open-duration) ease-(--motion-open-easing) pointer-coarse:min-h-11"
        >
          <GitBranch className="size-4 shrink-0" aria-hidden />
          <span>
            Saved to <span className="break-all font-mono">{branch}</span>. The folder is
            as it was.
          </span>
        </p>
      ) : (
        <Callout error={saving.error}>
          <HostButton
            className="w-full"
            busy={saving.busy}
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
    </section>
  );
}
