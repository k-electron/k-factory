import { ArrowRight, Play, Square, TerminalSquare } from "lucide-react";
import { useEffect, useState } from "react";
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
import type {
  Move,
  Session,
  SessionOpen,
  SessionState,
} from "../../../src/shared/api.ts";
import {
  effectiveLaunchOptions,
  LAUNCH_OPTION_NAMES,
  type LaunchOptions,
} from "../../../src/shared/launch-options.ts";
import {
  isSessionPolicy,
  SESSION_POLICIES,
  type SessionPolicy,
} from "../../../src/shared/pipeline.ts";
import { type AppState, api, type Idea, type Workspace } from "../api";
import { useIsPhone } from "../hooks";
import { LAUNCH_OPTION_LABELS } from "../launchOptions";
import { moveIdeaTo, moveTargets, nextMove } from "../move";
import { pickerValueOf, placeLabel } from "../place";
import { navigate } from "../route";
import { SESSION_POLICY_LABELS } from "../sessionPolicy";
import { ErrorAlert } from "./ErrorAlert";

/**
 * An Idea, opened: its details, where it is in the Pipeline, the Session to open at its Stage
 * and its History. The Session's Prompt and Launch options come from the Stage and the
 * Workspace's Overrides; the Prompt is edited in the terminal, before it is sent.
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
  const opens = state.sessionOpens.filter((o) => o.ideaId === idea.id);

  return (
    <>
      <SheetHeader>
        <SheetTitle>{idea.title}</SheetTitle>
        <SheetDescription>
          {idea.doneAt !== null
            ? "Done"
            : stage
              ? `${stage.name} stage`
              : "In the Idea queue"}{" "}
          · {workspace.name}
        </SheetDescription>
      </SheetHeader>
      <div className="grid gap-5 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <IdeaFields idea={idea} stages={state.stages} />
        <Separator />
        {stage ? (
          <OpenSession
            key={`${idea.id}:${stage.id}`}
            idea={idea}
            workspace={workspace}
            stage={stage}
            last={last}
          />
        ) : (
          <p className="text-muted-foreground text-sm">
            {idea.doneAt !== null
              ? "The Idea is Done. Move it back onto a Stage to open a Session for it."
              : "Move the Idea onto a Stage to open a Session for it."}
          </p>
        )}
        {opens.length > 0 || moves.length > 0 ? (
          <>
            <Separator />
            <History
              moves={moves}
              opens={opens}
              sessions={sessions}
              stages={state.stages}
            />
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

  const next = nextMove(idea, stages);
  return (
    <FieldGroup>
      {next ? (
        <Button
          size="lg"
          className="w-full"
          onClick={() => void moveIdeaTo(idea.id, next.value)}
        >
          {next.label}
          <ArrowRight />
        </Button>
      ) : null}
      <Field>
        <FieldLabel htmlFor="idea-stage">Stage</FieldLabel>
        <Select
          value={pickerValueOf(idea)}
          onValueChange={(value) => void moveIdeaTo(idea.id, value)}
        >
          <SelectTrigger id="idea-stage" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {moveTargets(idea, stages).map((target) => (
              <SelectItem key={target.value} value={target.value}>
                {target.label}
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
          placeholder="Opened when the Idea enters the Pipeline"
          autoCapitalize="off"
          value={issue}
          onChange={(event) => setIssue(event.target.value)}
          onBlur={() => issue !== idea.issue && save({ issue })}
        />
        {idea.issueError && (
          <FieldDescription>No Issue was opened: {idea.issueError}</FieldDescription>
        )}
      </Field>
    </FieldGroup>
  );
}

function OpenSession({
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
  const [mode, setMode] = useState<SessionPolicy>(last ? stage.policy : "fresh");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const launch = effectiveLaunchOptions(stage.launch, workspace.overrides[stage.id]);

  const open = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const { sessionId } = await api.openSession(idea.id, { mode });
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
              ? "Carries on in the running Session."
              : "Resumes the Idea's last Claude conversation."}{" "}
          The {stage.name} Prompt is typed into Claude Code's input for you to edit and
          send.
        </FieldDescription>
      </Field>
      {continuesRunning ? null : <LaunchSummary launch={launch} />}
      <ErrorAlert error={error} />
      <Button onClick={open} disabled={busy || workspace.missing}>
        <Play /> {continuesRunning ? "Type into Session" : "Start Session"}
      </Button>
    </section>
  );
}

/** The Launch options a new Session gets: the Stage's, with the Workspace's Overrides. */
function LaunchSummary({ launch }: { launch: LaunchOptions }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Launch options">
      {LAUNCH_OPTION_NAMES.map((name) => (
        <li key={name}>
          <Badge variant="outline">
            {LAUNCH_OPTION_LABELS[name]}: {launch[name]}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

const SESSION_STATE_LABELS: Record<SessionState, string> = {
  running: "Running",
  exited: "Exited",
  stopped: "Stopped",
};

/** Where the Idea has been: its Moves and Session opens, newest last. */
function History({
  moves,
  opens,
  sessions,
  stages,
}: {
  moves: Move[];
  opens: SessionOpen[];
  sessions: Session[];
  stages: AppState["stages"];
}) {
  const events = [
    ...moves.map((move) => ({ at: move.createdAt, move })),
    ...opens.map((open) => ({ at: open.createdAt, open })),
  ]
    // At the same moment a Move comes first: a Move is what opens a Session.
    .sort((a, b) => a.at - b.at || Number("open" in a) - Number("open" in b));
  // Opens arrive oldest first, so the last one seen for each Session is its newest.
  const newestOpen = new Map(opens.map((open) => [open.sessionId, open.id]));
  return (
    <section className="grid gap-2" aria-label="History">
      <h2 className="font-medium">History</h2>
      <ol className="grid gap-1">
        {events.map((event) =>
          "move" in event ? (
            <li key={event.move.id} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate">
                {placeLabel(stages, event.move.fromStageId, event.move.fromDone)} →{" "}
                {placeLabel(stages, event.move.toStageId, event.move.toDone)}
              </span>
              <When at={event.at} />
            </li>
          ) : (
            <SessionItem
              key={event.open.id}
              open={event.open}
              session={sessions.find((s) => s.id === event.open.sessionId)}
              newest={newestOpen.get(event.open.sessionId) === event.open.id}
              stages={stages}
            />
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

/** A Session open in the History, with the Session's state and the controls it still has. */
function SessionItem({
  open,
  session,
  newest,
  stages,
}: {
  open: SessionOpen;
  session: Session | undefined;
  /** Whether this is the Session's newest open, the one row that carries its controls. */
  newest: boolean;
  stages: AppState["stages"];
}) {
  const state = session?.state ?? "stopped";
  return (
    <li className="flex items-center gap-2 text-sm">
      <Badge variant={state === "stopped" ? "outline" : "secondary"}>
        {SESSION_STATE_LABELS[state]}
      </Badge>
      <span className="min-w-0 flex-1 truncate">
        Session at {placeLabel(stages, open.stageId)}
        {open.carriedOn ? ", carried on" : ""}
        {session ? ` · ${session.launch.model}` : ""}
      </span>
      <When at={open.createdAt} />
      {session && newest && state !== "stopped" ? (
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
            aria-label={state === "running" ? "Stop Session" : "Close Session"}
            onClick={() => void api.stopSession(session.id)}
          >
            <Square />
          </Button>
        </>
      ) : null}
    </li>
  );
}
