import { Play, Square, TerminalSquare } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { Move, Session, SessionState } from "../../../src/shared/api.ts";
import {
  effectiveLaunchOptions,
  type LaunchOptions,
} from "../../../src/shared/launch-options.ts";
import {
  isSessionPolicy,
  renderPrompt,
  SESSION_POLICIES,
  type SessionPolicy,
} from "../../../src/shared/pipeline.ts";
import { type AppState, api, type Idea, type Workspace } from "../api";
import { useIsPhone } from "../hooks";
import { IDEA_QUEUE, toStageId } from "../ideaQueue";
import { navigate } from "../route";
import { SESSION_POLICY_LABELS } from "../sessionPolicy";
import { LaunchOptionFields } from "./LaunchOptionFields";

/**
 * An Idea, opened: its details, where it is in the Pipeline, and the Session to fire at its
 * Stage. The Prompt and Launch options come from the Stage and the Workspace's overrides, and
 * can be edited for this one firing before it goes.
 */
export function IdeaSheet({
  state,
  workspace,
  idea,
  onOpenChange,
}: {
  state: AppState;
  workspace: Workspace;
  idea: Idea | undefined;
  onOpenChange: (open: boolean) => void;
}) {
  const phone = useIsPhone();
  return (
    <Sheet open={idea !== undefined} onOpenChange={onOpenChange}>
      <SheetContent
        side={phone ? "bottom" : "right"}
        className="max-h-[92dvh] gap-0 overflow-y-auto sm:max-w-lg"
      >
        {idea ? <IdeaDetails state={state} workspace={workspace} idea={idea} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function IdeaDetails({
  state,
  workspace,
  idea,
}: {
  state: AppState;
  workspace: Workspace;
  idea: Idea;
}) {
  const stage = state.stages.find((s) => s.id === idea.stageId);
  const sessions = state.sessions
    .filter((s) => s.ideaId === idea.id)
    .sort((a, b) => b.createdAt - a.createdAt);
  const last = sessions[0];
  const moves = state.moves.filter((m) => m.ideaId === idea.id);

  return (
    <>
      <SheetHeader>
        <SheetTitle>{idea.title}</SheetTitle>
        <SheetDescription>
          {stage ? `${stage.name} stage` : "In the Idea queue"} · {workspace.name}
        </SheetDescription>
      </SheetHeader>
      <div className="grid gap-5 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <IdeaFields idea={idea} stages={state.stages} />
        <Separator />
        {stage ? (
          <FireForm
            key={`${idea.id}:${stage.id}`}
            idea={idea}
            workspace={workspace}
            stage={stage}
            last={last}
          />
        ) : (
          <p className="text-muted-foreground text-sm">
            Move the Idea onto a Stage to open a Session for it.
          </p>
        )}
        {sessions.length > 0 || moves.length > 0 ? (
          <>
            <Separator />
            <History moves={moves} sessions={sessions} stages={state.stages} />
          </>
        ) : null}
      </div>
    </>
  );
}

function IdeaFields({ idea, stages }: { idea: Idea; stages: AppState["stages"] }) {
  const [title, setTitle] = useState(idea.title);
  const [notes, setNotes] = useState(idea.notes);
  const [issue, setIssue] = useState(idea.issue);
  // Another Device may change the Idea; take its values unless this one is mid-edit.
  useEffect(() => setTitle(idea.title), [idea.title]);
  useEffect(() => setNotes(idea.notes), [idea.notes]);
  useEffect(() => setIssue(idea.issue), [idea.issue]);

  const save = (change: { title?: string; notes?: string; issue?: string }) => {
    void api.updateIdea(idea.id, change);
  };

  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="idea-stage">Stage</FieldLabel>
        <Select
          value={idea.stageId ?? IDEA_QUEUE}
          onValueChange={(value) => void api.moveIdea(idea.id, toStageId(value))}
        >
          <SelectTrigger id="idea-stage" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={IDEA_QUEUE}>Idea queue</SelectItem>
            {stages.map((stage) => (
              <SelectItem key={stage.id} value={stage.id}>
                {stage.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor="idea-title">Title</FieldLabel>
        <Input
          id="idea-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={() => title.trim() && title !== idea.title && save({ title })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="idea-notes">Notes</FieldLabel>
        <Textarea
          id="idea-notes"
          rows={3}
          placeholder="Anything the agent should know"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          onBlur={() => notes !== idea.notes && save({ notes })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="idea-issue">GitHub issue</FieldLabel>
        <Input
          id="idea-issue"
          placeholder="#12 or a link, once the spec is published"
          autoCapitalize="off"
          value={issue}
          onChange={(event) => setIssue(event.target.value)}
          onBlur={() => issue !== idea.issue && save({ issue })}
        />
      </Field>
    </FieldGroup>
  );
}

function FireForm({
  idea,
  workspace,
  stage,
  last,
}: {
  idea: Idea;
  workspace: Workspace;
  stage: AppState["stages"][number];
  last: Session | undefined;
}) {
  const initialPrompt = useMemo(
    () =>
      renderPrompt(stage.prompt, {
        title: idea.title,
        notes: idea.notes,
        issue: idea.issue,
      }),
    [stage.prompt, idea.title, idea.notes, idea.issue],
  );
  const [prompt, setPrompt] = useState(initialPrompt);
  const [mode, setMode] = useState<SessionPolicy>(last ? stage.policy : "fresh");
  const [launch, setLaunch] = useState<LaunchOptions>(() =>
    effectiveLaunchOptions(stage.launch, workspace.overrides[stage.id]),
  );
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const fire = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const { sessionId } = await api.openSession(idea.id, { prompt, mode, launch });
      navigate({ page: "terminal", sessionId });
    } catch (caught) {
      setError((caught as Error).message);
      setBusy(false);
    }
  };

  const continuesRunning = mode === "continue" && last?.state === "running";

  return (
    <section className="grid gap-4" aria-label="Open a Session">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium">{stage.name}: open a Session</h2>
        {last && last.state !== "stopped" ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate({ page: "terminal", sessionId: last.id })}
          >
            <TerminalSquare /> Terminal
          </Button>
        ) : null}
      </div>
      <Field>
        <FieldLabel>Session</FieldLabel>
        <Tabs
          value={mode}
          onValueChange={(value) => {
            if (isSessionPolicy(value)) setMode(value);
          }}
        >
          <TabsList className="w-full">
            {SESSION_POLICIES.map((option) => (
              <TabsTrigger
                key={option}
                value={option}
                disabled={option === "continue" && !last}
              >
                {SESSION_POLICY_LABELS[option]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <FieldDescription>
          {mode === "fresh"
            ? "Starts a new Claude conversation."
            : continuesRunning
              ? "Types the Prompt into the running Session."
              : "Resumes the Idea's last Claude conversation."}
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="fire-prompt">Prompt</FieldLabel>
        <Textarea
          id="fire-prompt"
          rows={6}
          className="font-mono text-xs"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
        />
        <FieldDescription>
          Edit it before you fire, or leave it empty to start idle.
        </FieldDescription>
      </Field>
      {continuesRunning ? null : (
        <LaunchOptionFields idPrefix="fire" value={launch} onChange={setLaunch} />
      )}
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Button onClick={fire} disabled={busy || workspace.missing}>
        <Play /> {continuesRunning ? "Send to Session" : "Start Session"}
      </Button>
    </section>
  );
}

const SESSION_STATE_LABELS: Record<SessionState, string> = {
  running: "Running",
  exited: "Exited",
  stopped: "Stopped",
};

/** The name of a Stage, or the Idea queue for null. */
function stageLabel(stages: AppState["stages"], stageId: string | null): string {
  if (stageId === null) return "Idea queue";
  return stages.find((s) => s.id === stageId)?.name ?? "A removed Stage";
}

/** Where the Idea has been: its Moves and Sessions, newest last. */
function History({
  moves,
  sessions,
  stages,
}: {
  moves: Move[];
  sessions: Session[];
  stages: AppState["stages"];
}) {
  const events = [
    ...moves.map((move) => ({ at: move.createdAt, move })),
    ...sessions.map((session) => ({ at: session.createdAt, session })),
  ]
    // At the same moment a Move comes first: a Move is what opens a Session.
    .sort((a, b) => a.at - b.at || Number("session" in a) - Number("session" in b));
  return (
    <section className="grid gap-2" aria-label="History">
      <h2 className="font-medium">History</h2>
      <ol className="grid gap-1">
        {events.map((event) =>
          "move" in event ? (
            <li key={event.move.id} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate">
                {stageLabel(stages, event.move.fromStageId)} →{" "}
                {stageLabel(stages, event.move.toStageId)}
              </span>
              <When at={event.at} />
            </li>
          ) : (
            <SessionItem key={event.session.id} session={event.session} stages={stages} />
          ),
        )}
      </ol>
    </section>
  );
}

function When({ at }: { at: number }) {
  return (
    <time
      className="shrink-0 text-muted-foreground text-xs"
      dateTime={new Date(at).toISOString()}
    >
      {new Date(at).toLocaleString()}
    </time>
  );
}

function SessionItem({
  session,
  stages,
}: {
  session: Session;
  stages: AppState["stages"];
}) {
  return (
    <li className="flex items-center gap-2 text-sm">
      <Badge variant={session.state === "stopped" ? "outline" : "secondary"}>
        {SESSION_STATE_LABELS[session.state]}
      </Badge>
      <span className="min-w-0 flex-1 truncate">
        Session at {stageLabel(stages, session.stageId)} · {session.launch.model}
      </span>
      <When at={session.createdAt} />
      {session.state !== "stopped" ? (
        <>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Open terminal"
            onClick={() => navigate({ page: "terminal", sessionId: session.id })}
          >
            <TerminalSquare />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={session.state === "running" ? "Stop Session" : "Close Session"}
            onClick={() => void api.stopSession(session.id)}
          >
            <Square />
          </Button>
        </>
      ) : null}
    </li>
  );
}
