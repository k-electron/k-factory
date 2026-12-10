import { ArrowLeft, GitBranch } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ItemActions, ItemContent, ItemGroup } from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import type {
  ChangedFile,
  RecoveredConversation,
  RecoverView as RecoverRead,
  UnsavedWork,
} from "../../../src/shared/api.ts";
import { failureMessage, useAction, useFailureAt } from "../action";
import { api, type Idea } from "../api";
import { navigate } from "../route";
import { AppSheetBody } from "./AppSheet";
import { Callout } from "./Callout";
import { ListRow, ListRowTitle } from "./ListRow";

/**
 * Recover, in the Idea's sheet in place of its details (ticket 152, ADR 0026): every
 * conversation the Idea had, any of which resumes in a new Session at its Stage, and the
 * Workspace folder's unsaved work, which Save to a branch keeps on a rescue branch without
 * touching the folder.
 */
export function RecoverView({ idea, onBack }: { idea: Idea; onBack: () => void }) {
  const [read, setRead] = useState<RecoverRead | { error: string } | undefined>();
  useEffect(() => {
    let current = true;
    api
      .recover(idea.id)
      .then((found) => current && setRead(found))
      .catch((caught) => current && setRead({ error: failureMessage(caught) }));
    return () => {
      current = false;
    };
  }, [idea.id]);

  return (
    <>
      <SheetHeader className="flex-row items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="-ml-2 size-9"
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
        {read === undefined ? (
          <p className="flex items-center gap-2 text-muted-foreground text-sm">
            <Spinner /> Reading the Idea's conversations and folder…
          </p>
        ) : "error" in read ? (
          <Alert variant="destructive" role="status">
            <AlertDescription>
              Can't read what there is to recover: {read.error}. Go back and open Recover
              again to try again.
            </AlertDescription>
          </Alert>
        ) : (
          <>
            <Conversations conversations={read.conversations} ideaId={idea.id} />
            <Separator />
            <UnsavedWorkSection changes={read.changes} ideaId={idea.id} />
          </>
        )}
      </AppSheetBody>
    </>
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
  const resuming = useFailureAt();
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
            Newest first. Resume opens a new Session at the Idea's Stage, in that
            conversation.
          </p>
          <ItemGroup>
            {conversations.map((conversation) => {
              const resume = resuming.at(conversation.conversationId);
              const missing = TRANSCRIPT_WORDS[conversation.transcript];
              return (
                <ListRow key={conversation.conversationId}>
                  <ItemContent className="min-w-0">
                    <ListRowTitle className="block truncate">
                      {conversation.stage || "A removed Stage"} · {conversation.model}
                    </ListRowTitle>
                    <span className="flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
                      <time dateTime={new Date(conversation.seenAt).toISOString()}>
                        {new Date(conversation.seenAt).toLocaleString()}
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
                    <Callout error={resume.error}>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={resuming.busy}
                        onClick={() =>
                          void resume.attempt(
                            api
                              .resumeConversation(ideaId, conversation.conversationId)
                              .then((opened) =>
                                navigate({
                                  page: "terminal",
                                  sessionId: opened.sessionId,
                                }),
                              ),
                          )
                        }
                      >
                        Resume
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
            <Alert role="status">
              <GitBranch />
              <AlertDescription>
                <p>
                  Saved to <span className="font-mono">{branch}</span>. The folder is as
                  it was.
                </p>
              </AlertDescription>
            </Alert>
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
