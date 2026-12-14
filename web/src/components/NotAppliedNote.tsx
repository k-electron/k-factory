import { TriangleAlert } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { NotApplied } from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { type AppState, api, type Idea } from "../api";
import { notAppliedWords, placeNamed } from "../githubStatus";
import { moveIdeaTo } from "../move";
import { DONE, IDEA_QUEUE } from "../place";
import { useStepHere } from "../route";
import { Callout } from "./Callout";
import { useConfirmFinish } from "./FinishConfirmation";
import { HostButton, HostDialogAction } from "./HostWait";

/**
 * The board changes a sync didn't apply because GitHub changed the same field first (#89), led
 * by the Idea's sheet until the Owner settles them (ticket 363, Storyboard 13, ADR 0060): each
 * with GitHub's value and theirs, Keep GitHub's for them all, and Use mine for each. `primary`
 * says Keep GitHub's is the sheet's one default, which it is unless a Session leads.
 */
export function NotAppliedNote({
  idea,
  stages,
  primary,
}: {
  idea: Idea;
  stages: AppState["stages"];
  primary: boolean;
}) {
  const keeping = useAction();
  // With one change, its Use mine sits beside Keep GitHub's; with more, each under its values.
  const alone = idea.notApplied.length === 1;
  const keep = (
    <Callout error={keeping.error}>
      <HostButton
        variant={primary ? "default" : "outline"}
        className="pointer-coarse:h-11"
        busy={keeping.busy}
        onClick={() => void keeping.run(() => api.keepGitHubs(idea.id))}
      >
        Keep GitHub's
      </HostButton>
    </Callout>
  );
  return (
    <Alert variant="attention" role="status">
      <TriangleAlert />
      <AlertTitle>
        {alone
          ? "A change wasn't applied"
          : `${idea.notApplied.length} changes weren't applied`}
      </AlertTitle>
      <AlertDescription className="gap-3">
        {idea.notApplied.map((edit) => (
          <div key={edit.field} className="grid gap-2">
            <p>{notAppliedWords(edit).text}</p>
            <Value label="On GitHub" text={githubValue(idea, edit, stages)} />
            <Value label="Yours" text={yoursValue(edit)} />
            {alone ? null : <UseMine idea={idea} edit={edit} stages={stages} />}
          </div>
        ))}
        <div className="flex flex-wrap items-start gap-2">
          {keep}
          {alone && idea.notApplied[0] ? (
            <UseMine idea={idea} edit={idea.notApplied[0]} stages={stages} />
          ) : null}
        </div>
      </AlertDescription>
    </Alert>
  );
}

/** What GitHub kept, which is what the board shows now (ADR 0014). */
function githubValue(idea: Idea, edit: NotApplied, stages: AppState["stages"]): string {
  if (edit.field === "title") return idea.title;
  if (edit.field === "notes") return idea.notes;
  if (idea.doneAt !== null) return "Done";
  return placeNamed(
    stages.find((stage) => stage.id === idea.stageId)?.name ?? "Idea queue",
  );
}

function yoursValue(edit: NotApplied): string {
  return edit.field === "place" ? placeNamed(edit.board) : edit.board;
}

/**
 * One labelled value, in a well so the Owner's own words read as quoted text. Past four lines it
 * is clamped, and Show all opens the rest in place.
 */
function Value({ label, text }: { label: string; text: string }) {
  const textId = useId();
  const [open, setOpen] = useState(false);
  const shown = useRef<HTMLParagraphElement>(null);
  const [clamped, setClamped] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new text is measured again.
  useLayoutEffect(() => {
    const element = shown.current;
    if (element && !open) setClamped(element.scrollHeight > element.clientHeight + 1);
  }, [text, open]);
  return (
    // A fieldset for its group and name; it holds no control but Show all.
    <fieldset className="grid gap-1">
      <legend className="mb-1 font-medium text-xs">{label}</legend>
      <p
        id={textId}
        ref={shown}
        className={cn(
          "whitespace-pre-wrap rounded-md bg-shade-inset px-3 py-2 text-foreground wrap-anywhere",
          open ? null : "line-clamp-4",
        )}
      >
        {text || "Nothing"}
      </p>
      {clamped || open ? (
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={open}
          aria-controls={textId}
          className="justify-self-start text-current pointer-coarse:min-h-11"
          onClick={() => setOpen(!open)}
        >
          {open ? "Show less" : "Show all"}
        </Button>
      ) : null}
    </fieldset>
  );
}

/**
 * Puts the Owner's value back as a new board change, which the next sync writes (ADR 0060): a
 * title at once, notes once asked, since they replace the Issue's body, and a place by a Move
 * back, which settles the note itself.
 */
function UseMine({
  idea,
  edit,
  stages,
}: {
  idea: Idea;
  edit: NotApplied;
  stages: AppState["stages"];
}) {
  if (edit.field === "notes") return <UseMyNotes idea={idea} notes={edit.board} />;
  if (edit.field === "title") return <UseMyTitle idea={idea} title={edit.board} />;
  return <MoveBack idea={idea} place={edit.board} stages={stages} />;
}

/** Saves a field's board text back, then settles that field's note. */
const putBack = (idea: Idea, field: "title" | "notes", text: string) => async () => {
  await api.updateIdea(idea.id, { [field]: text });
  await api.clearNotApplied(idea.id, field);
};

function UseMyTitle({ idea, title }: { idea: Idea; title: string }) {
  const using = useAction();
  return (
    <Callout error={using.error}>
      <HostButton
        variant="outline"
        className="pointer-coarse:h-11"
        busy={using.busy}
        onClick={() => void using.run(putBack(idea, "title", title))}
      >
        Use mine
      </HostButton>
    </Callout>
  );
}

function UseMyNotes({ idea, notes }: { idea: Idea; notes: string }) {
  const using = useAction();
  // The question is a step the phone's Back closes, onto the Idea's sheet (ticket 435).
  const asking = useStepHere("replace-notes");
  return (
    <AlertDialog
      open={asking.shown}
      onOpenChange={(open) => {
        if (open) return asking.show();
        asking.close();
        using.clear();
      }}
    >
      <AlertDialogTrigger asChild>
        <HostButton variant="outline" className="pointer-coarse:h-11">
          Use mine
        </HostButton>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Replace {idea.title}'s notes with yours?</AlertDialogTitle>
          <AlertDialogDescription>
            The Issue's body on GitHub is replaced. GitHub keeps its edit history.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep GitHub's</AlertDialogCancel>
          <Callout error={using.error}>
            <HostDialogAction
              variant="destructive"
              busy={using.busy}
              onClick={async (event) => {
                event.preventDefault();
                if (await using.run(putBack(idea, "notes", notes))) asking.leave();
              }}
            >
              Replace notes
            </HostDialogAction>
          </Callout>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Moves the Idea back to the place the board had: a Stage, the Idea queue, or Done through the
 * usual Finish question. A Stage since deleted offers nothing.
 */
function MoveBack({
  idea,
  place,
  stages,
}: {
  idea: Idea;
  place: string;
  stages: AppState["stages"];
}) {
  const moving = useAction();
  const confirmFinish = useConfirmFinish();
  const value =
    place === "Done"
      ? DONE
      : place === "Idea queue"
        ? IDEA_QUEUE
        : stages.find((stage) => stage.name === place)?.id;
  if (value === undefined) return null;
  return (
    <Callout error={moving.error}>
      <HostButton
        variant="outline"
        className="pointer-coarse:h-11"
        busy={moving.busy}
        onClick={() => void moving.run(() => moveIdeaTo(idea, value, confirmFinish))}
      >
        {value === DONE ? "Finish" : `Move back to ${placeNamed(place)}`}
      </HostButton>
    </Callout>
  );
}
