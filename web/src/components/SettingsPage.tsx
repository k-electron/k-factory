import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { LaunchOptions } from "../../../src/shared/launch-options.ts";
import type { SessionPolicy } from "../../../src/shared/pipeline.ts";
import { type AppState, api, type Stage, type VersionInfo } from "../api";
import { swapped } from "../order";
import { navigate } from "../route";
import { lastUpdateWords, runningWords } from "../version";
import { AppearanceCard } from "./AppearanceCard";
import { ErrorAlert } from "./ErrorAlert";
import { LaunchOptionFields } from "./LaunchOptionFields";
import { RoutesField } from "./RoutesField";
import { SessionPolicyField } from "./SessionPolicyField";
import { TopBar } from "./TopBar";

/**
 * The global Pipeline: every Stage's name, Prompt, Session policy and Launch options, their
 * order, and adding and removing Stages. Changes reach Sessions opened afterwards; running
 * ones keep what they started with.
 */
export function SettingsPage({ state }: { state: AppState }) {
  const order = state.stages.map((s) => s.id);
  /** Moves the Stage at `index` one place up (-1) or down (1), if it isn't at that end. */
  const mover = (index: number, by: -1 | 1) => {
    const next = swapped(order, index, by);
    return next ? () => api.reorderStages(next) : undefined;
  };
  return (
    <div className="flex h-full flex-col">
      <TopBar
        title="Pipeline"
        subtitle="Global settings"
        onBack={() => navigate({ page: "home" })}
      />
      <main className="flex-1 overflow-y-auto p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        <p className="mx-auto mb-3 max-w-2xl text-muted-foreground text-sm">
          Prompts can use {"{{title}}"}, {"{{notes}}"} and {"{{issue}}"} from the Idea.
          Changes apply to Sessions opened from now on.
        </p>
        <ol className="mx-auto grid max-w-2xl gap-3" aria-label="Stages">
          {state.stages.map((stage, index) => (
            <li key={stage.id}>
              <StageCard
                stage={stage}
                stages={state.stages}
                index={index}
                moveUp={mover(index, -1)}
                moveDown={mover(index, 1)}
              />
            </li>
          ))}
        </ol>
        <AddStageForm />
        <AppearanceCard />
        <VersionCard />
      </main>
    </div>
  );
}

/** The commit the Host runs and how its hourly update last went (#8). */
function VersionCard() {
  const [version, setVersion] = useState<VersionInfo>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    api.version().then(setVersion, (caught) => setError((caught as Error).message));
  }, []);
  return (
    <Card
      className="mx-auto mt-6 max-w-2xl gap-2 py-4"
      role="region"
      aria-labelledby="version"
    >
      <CardHeader className="px-4">
        <CardTitle id="version" role="heading" aria-level={2} className="text-sm">
          Version
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-1 px-4 text-sm">
        <ErrorAlert error={error} />
        {version && (
          <>
            <p className="break-words font-mono text-xs">
              {runningWords(version.running, Date.now())}
            </p>
            <p className="text-muted-foreground">
              {lastUpdateWords(version.lastUpdate, Date.now())}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function AddStageForm() {
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(undefined);
    try {
      await api.addStage(name.trim());
      setName("");
    } catch (caught) {
      setError((caught as Error).message);
    }
  };
  return (
    <form onSubmit={submit} className="mx-auto mt-3 max-w-2xl">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="new-stage">New Stage</FieldLabel>
          <div className="flex gap-2">
            <Input
              id="new-stage"
              placeholder="Its name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <Button type="submit" disabled={name.trim() === ""}>
              <Plus /> Add Stage
            </Button>
          </div>
          <FieldDescription>
            It goes at the end of the Pipeline, Fresh, with Claude Code's own model,
            effort and advisor.
          </FieldDescription>
        </Field>
        <ErrorAlert error={error} />
      </FieldGroup>
    </form>
  );
}

function StageCard({
  stage,
  stages,
  index,
  moveUp,
  moveDown,
}: {
  stage: Stage;
  stages: Stage[];
  index: number;
  /** Moves the Stage one place up; undefined for the first Stage. */
  moveUp: (() => Promise<void>) | undefined;
  /** Moves the Stage one place down; undefined for the last Stage. */
  moveDown: (() => Promise<void>) | undefined;
}) {
  const [error, setError] = useState<string>();
  const attempt = (work: Promise<unknown>) => {
    setError(undefined);
    work.catch((caught: Error) => setError(caught.message));
  };
  const [name, setName] = useState(stage.name);
  const [prompt, setPrompt] = useState(stage.prompt);
  const [returnPrompt, setReturnPrompt] = useState(stage.returnPrompt);
  const [policy, setPolicy] = useState<SessionPolicy>(stage.policy);
  const [launch, setLaunch] = useState<LaunchOptions>(stage.launch);
  const [saved, setSaved] = useState(true);
  // Reset to the saved values only when they change, so a Route change on this card (which
  // hands over a new Stage object) keeps an edit that isn't saved yet.
  const savedValues = JSON.stringify([
    stage.name,
    stage.prompt,
    stage.returnPrompt,
    stage.policy,
    stage.launch,
  ]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: savedValues stands for the five
  useEffect(() => {
    setName(stage.name);
    setPrompt(stage.prompt);
    setReturnPrompt(stage.returnPrompt);
    setPolicy(stage.policy);
    setLaunch(stage.launch);
    setSaved(true);
  }, [savedValues]);

  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setSaved(false);
    };

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4">
        <CardTitle role="heading" aria-level={2} className="text-sm">
          {index + 1}. {stage.name}
        </CardTitle>
        {/* Thumb-sized controls, with Remove set apart from the moves. */}
        <CardAction className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label={`Move ${stage.name} up`}
            disabled={!moveUp}
            onClick={() => moveUp && attempt(moveUp())}
          >
            <ArrowUp />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label={`Move ${stage.name} down`}
            disabled={!moveDown}
            onClick={() => moveDown && attempt(moveDown())}
          >
            <ArrowDown />
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="ml-3 size-10"
                aria-label={`Remove ${stage.name}`}
              >
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove {stage.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Its Prompt, Launch options and every Workspace's Overrides for it go.
                  Ideas that passed through it keep it in their History. A Stage that
                  holds Ideas can't be removed.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => attempt(api.deleteStage(stage.id))}>
                  Remove
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardAction>
      </CardHeader>
      <CardContent className="px-4">
        <FieldGroup>
          <ErrorAlert error={error} />
          <Field>
            <FieldLabel htmlFor={`stage-name-${stage.id}`}>Name</FieldLabel>
            <Input
              id={`stage-name-${stage.id}`}
              value={name}
              onChange={(event) => edit(setName)(event.target.value)}
            />
          </Field>
          <PromptField
            id={`stage-prompt-${stage.id}`}
            label="Prompt"
            value={prompt}
            onChange={edit(setPrompt)}
          />
          <SessionPolicyField value={policy} onChange={edit(setPolicy)}>
            Continue carries on the Idea's last conversation, for Stages that build on it.
          </SessionPolicyField>
          {/* Only a Continue Stage can be returned to in the same conversation (issue 101). */}
          {policy === "continue" && (
            <PromptField
              id={`stage-return-prompt-${stage.id}`}
              label="Return Prompt"
              value={returnPrompt}
              onChange={edit(setReturnPrompt)}
            >
              Typed instead of the Prompt when an Idea comes back here in the same
              conversation. Leave it empty to type the Prompt again.
            </PromptField>
          )}
          <LaunchOptionFields
            idPrefix={`stage-${stage.id}`}
            value={launch}
            onChange={edit(setLaunch)}
          />
          <Button
            disabled={saved || name.trim() === ""}
            onClick={() =>
              attempt(
                api.updateStage(stage.id, { name, prompt, returnPrompt, policy, launch }),
              )
            }
          >
            {saved ? "Saved" : "Save"}
          </Button>
          <FieldSeparator />
          {/* Routes save as they change, so they sit apart from the Save above. */}
          <RoutesField stage={stage} stages={stages} attempt={attempt} />
        </FieldGroup>
      </CardContent>
    </Card>
  );
}

/** A Prompt template, in the monospace the terminal shows it in. */
function PromptField({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  /** What the Prompt is for, when its label doesn't say. */
  children?: ReactNode;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        rows={4}
        className="font-mono text-xs"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {children && <FieldDescription>{children}</FieldDescription>}
    </Field>
  );
}
