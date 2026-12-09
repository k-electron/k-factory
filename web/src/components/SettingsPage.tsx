import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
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
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { LaunchOptions } from "../../../src/shared/launch-options.ts";
import {
  isSessionPolicy,
  SESSION_POLICIES,
  type SessionPolicy,
} from "../../../src/shared/pipeline.ts";
import { type AppState, api, type Stage } from "../api";
import { navigate } from "../route";
import { SESSION_POLICY_LABELS } from "../sessionPolicy";
import { ErrorAlert } from "./ErrorAlert";
import { LaunchOptionFields } from "./LaunchOptionFields";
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
                index={index}
                moveUp={mover(index, -1)}
                moveDown={mover(index, 1)}
              />
            </li>
          ))}
        </ol>
        <AddStageForm />
      </main>
    </div>
  );
}

/**
 * The ids in `order` with the one at `index` swapped with its neighbour `by` places away, or
 * undefined when there is no such neighbour.
 */
function swapped(order: string[], index: number, by: -1 | 1): string[] | undefined {
  const next = [...order];
  const [a, b] = [next[index], next[index + by]];
  if (a === undefined || b === undefined) return undefined;
  next[index] = b;
  next[index + by] = a;
  return next;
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
  index,
  moveUp,
  moveDown,
}: {
  stage: Stage;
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
  const [policy, setPolicy] = useState<SessionPolicy>(stage.policy);
  const [launch, setLaunch] = useState<LaunchOptions>(stage.launch);
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    setName(stage.name);
    setPrompt(stage.prompt);
    setPolicy(stage.policy);
    setLaunch(stage.launch);
    setSaved(true);
  }, [stage]);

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
          <Field>
            <FieldLabel htmlFor={`stage-prompt-${stage.id}`}>Prompt</FieldLabel>
            <Textarea
              id={`stage-prompt-${stage.id}`}
              rows={4}
              className="font-mono text-xs"
              value={prompt}
              onChange={(event) => edit(setPrompt)(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel>Session policy</FieldLabel>
            <Tabs
              value={policy}
              onValueChange={(value) => {
                if (isSessionPolicy(value)) edit(setPolicy)(value);
              }}
            >
              <TabsList className="w-full">
                {SESSION_POLICIES.map((option) => (
                  <TabsTrigger key={option} value={option}>
                    {SESSION_POLICY_LABELS[option]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <FieldDescription>
              Continue carries on the Idea's last conversation, for Stages that build on
              it.
            </FieldDescription>
          </Field>
          <LaunchOptionFields
            idPrefix={`stage-${stage.id}`}
            value={launch}
            onChange={edit(setLaunch)}
          />
          <Button
            disabled={saved || name.trim() === ""}
            onClick={() =>
              attempt(api.updateStage(stage.id, { name, prompt, policy, launch }))
            }
          >
            {saved ? "Saved" : "Save"}
          </Button>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
