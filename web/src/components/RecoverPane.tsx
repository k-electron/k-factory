import { ArrowLeft, GitBranch, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ItemActions, ItemContent, ItemGroup } from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  ChangedFile,
  RecoveredConversation,
  RecoverView,
  UnsavedWork,
} from "../../../src/shared/api.ts";
import { useAction, useFailureAt } from "../action";
import { ago } from "../ago";
import { api, type Idea } from "../api";
import { navigate } from "../route";
import { AppSheetBody } from "./AppSheet";
import { Callout } from "./Callout";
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
        <RecoverRead
          key={attempt}
          ideaId={idea.id}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      </AppSheetBody>
    </>
  );
}

function RecoverRead({ ideaId, onRetry }: { ideaId: string; onRetry: () => void }) {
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
      <Conversations conversations={read.conversations} ideaId={ideaId} />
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
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 1000);
    return () => clearTimeout(timer);
  }, []);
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

function Conversations({
  conversations,
  ideaId,
}: {
  conversations: RecoveredConversation[];
  ideaId: string;
}) {
  const carrying = useFailureAt();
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
            Newest first. Carry on opens a new Session at the Idea's Stage, in that
            conversation.
          </p>
          <ItemGroup>
            {conversations.map((conversation) => {
              const carryOn = carrying.at(conversation.conversationId);
              const missing = TRANSCRIPT_WORDS[conversation.transcript];
              return (
                <ListRow key={conversation.conversationId}>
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
                  </ItemContent>
                  <ItemActions>
                    <Callout error={carryOn.error}>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={carrying.busy}
                        onClick={() =>
                          void carryOn.attempt(
                            api
                              .carryOnIn(ideaId, conversation.conversationId)
                              .then((opened) =>
                                navigate({
                                  page: "terminal",
                                  sessionId: opened.sessionId,
                                }),
                              ),
                          )
                        }
                      >
                        <RotateCcw /> Carry on
                      </Button>
                    </Callout>
                  </ItemActions>
                </ListRow>
              );
            })}
          </ItemGroup>
        </>
      )}
    </section>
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
              <Button
                className="w-full"
                disabled={saving.busy}
                onClick={() =>
                  void saving.run(async () =>
                    setBranch((await api.saveToBranch(ideaId)).branch),
                  )
                }
              >
                <GitBranch /> Save to a branch
              </Button>
            </Callout>
          )}
        </>
      )}
    </section>
  );
}
