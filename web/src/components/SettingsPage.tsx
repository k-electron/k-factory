import { ArrowDown, ArrowUp, CircleAlert, Plus, Trash2 } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { useAction, useFailureAt } from "../action";
import { type AppState, api, type Stage, type VersionInfo } from "../api";
import { swapped } from "../order";
import { navigate } from "../route";
import { lastUpdateWords, runningWords } from "../version";
import { AppearanceCard } from "./AppearanceCard";
import { Callout } from "./Callout";
import { FROM_SETTINGS } from "./DesignPage";
import { HostButton } from "./HostWait";
import { LaunchOptionFields } from "./LaunchOptionFields";
import { PlanUsageDetail, usePlanNow } from "./PlanMeter";
import { RoutesField } from "./RoutesField";
import { SessionPolicyField } from "./SessionPolicyField";
import { SettingsSection } from "./SettingsSection";
import { TopBar } from "./TopBar";

/**
 * The global Pipeline: every Stage's name, Prompt, Session policy and Launch options, their
 * order, and adding and removing Stages. Changes reach Sessions opened afterwards; running
 * ones keep what they started with. Below it, this Device's Appearance and the Host's version.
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
        <PlanUsageSection plan={state.plan} />
        <AppearanceCard />
        <DesignSection />
        <VersionCard />
      </main>
    </div>
  );
}

/**
 * The plan's usage, account-wide (ticket 168): both windows with their reset times, and how
 * old the reading is. Before any reading, or on a plan with no limits, it says why it is empty.
 */
function PlanUsageSection({ plan }: { plan: AppState["plan"] }) {
  const now = usePlanNow(plan);
  const empty = now.fiveHour === null && now.sevenDay === null && now.limited === null;
  return (
    <SettingsSection id="plan-usage" title="Plan usage" className="px-4 text-sm">
      {empty ? (
        <p className="text-muted-foreground">
          No usage to show. It shows once a Session has replied, on a plan with usage
          limits.
        </p>
      ) : (
        <PlanUsageDetail plan={now} />
      )}
    </SettingsSection>
  );
}

/**
 * The way to the Design page (ticket 201): a rare job, so one level down here (principles 4
 * and 13).
 */
function DesignSection() {
  return (
    <SettingsSection
      id="design"
      title="Design"
      description="The design language as k-factory draws it, light and dark."
    >
      <Button
        variant="outline"
        className="pointer-coarse:h-11"
        onClick={() => navigate({ page: "design" }, FROM_SETTINGS)}
      >
        Show the design language
      </Button>
    </SettingsSection>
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
    <SettingsSection id="version" title="Version" className="grid gap-1 px-4 text-sm">
      {/* A page notice, since reading the version isn't something the Owner did (3.10). */}
      {error && (
        <Alert variant="destructive" role="status">
          <CircleAlert />
          <AlertDescription>
            Can't read the version: {error}. Reload Settings to try again.
          </AlertDescription>
        </Alert>
      )}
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
    </SettingsSection>
  );
}

function AddStageForm() {
  const [name, setName] = useState("");
  const adding = useAction();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await adding.run(() => api.addStage(name.trim()))) setName("");
  };
  return (
    <form onSubmit={submit} className="mx-auto mt-3 max-w-2xl">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="new-stage">New Stage</FieldLabel>
          <div className="flex gap-2">
            <Callout error={adding.error}>
              <Input
                id="new-stage"
                placeholder="Its name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Callout>
            <HostButton type="submit" disabled={name.trim() === ""}>
              <Plus /> Add Stage
            </HostButton>
          </div>
          <FieldDescription>
            It goes at the end of the Pipeline, Fresh, with Claude Code's own model,
            effort and advisor.
          </FieldDescription>
        </Field>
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
  // Each control's failure shows at that control (ticket 205).
  const saves = useFailureAt();
  const up = saves.at("up");
  const down = saves.at("down");
  const saving = saves.at("save");
  // Remove's dialog stays open until the request lands, and says why there if it fails.
  const removing = useAction();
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
          <Callout error={up.error}>
            <HostButton
              variant="ghost"
              size="icon"
              className="size-10"
              aria-label={`Move ${stage.name} up`}
              disabled={!moveUp}
              onClick={() => moveUp && up.attempt(moveUp())}
            >
              <ArrowUp />
            </HostButton>
          </Callout>
          <Callout error={down.error}>
            <HostButton
              variant="ghost"
              size="icon"
              className="size-10"
              aria-label={`Move ${stage.name} down`}
              disabled={!moveDown}
              onClick={() => moveDown && down.attempt(moveDown())}
            >
              <ArrowDown />
            </HostButton>
          </Callout>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <HostButton
                variant="ghost"
                size="icon"
                className="ml-3 size-10"
                aria-label={`Remove ${stage.name}`}
              >
                <Trash2 />
              </HostButton>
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
                <Callout error={removing.error}>
                  <AlertDialogAction
                    disabled={removing.busy}
                    onClick={(event) => {
                      event.preventDefault();
                      void removing.run(() => api.deleteStage(stage.id));
                    }}
                  >
                    Remove
                  </AlertDialogAction>
                </Callout>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardAction>
      </CardHeader>
      <CardContent className="px-4">
        <FieldGroup>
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
          <Callout error={saving.error}>
            <HostButton
              disabled={saved || name.trim() === ""}
              onClick={() =>
                saving.attempt(
                  api.updateStage(stage.id, {
                    name,
                    prompt,
                    returnPrompt,
                    policy,
                    launch,
                  }),
                )
              }
            >
              {saved ? "Saved" : "Save"}
            </HostButton>
          </Callout>
          <FieldSeparator />
          {/* Routes save as they change, so they sit apart from the Save above. */}
          <RoutesField stage={stage} stages={stages} saves={saves} />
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
