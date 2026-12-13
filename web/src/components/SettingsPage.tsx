import { CircleAlert, Plus } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import type { Flow } from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { type AppState, api, type Stage, type VersionInfo } from "../api";
import { useFirstDraw } from "../decoration";
import { reducedMotion } from "../motion";
import { closeTo, followLink, navigate, replaceRoute, routePath } from "../route";
import { SESSION_POLICY_LABELS } from "../sessionPolicy";
import { lastUpdateWords, runningWords } from "../version";
import { AppearanceSection } from "./AppearanceSection";
import { Callout } from "./Callout";
import { FROM_SETTINGS } from "./DesignPage";
import { FlowDot } from "./FlowDot";
import { HostButton } from "./HostWait";
import { PageMain } from "./PageMain";
import { PlanUsageDetail, usePlanNow } from "./PlanMeter";
import { SavedTextField } from "./SavedTextField";
import { SettingsFirstDraw, SettingsSection } from "./SettingsSection";
import { StageEditor } from "./StageEditor";
import { TopBar } from "./TopBar";
import { TO_VERSION } from "./UpdateFailedNotice";

/**
 * Settings (ticket 181): the global Pipeline's Stages as a list, each row opening that Stage's
 * editor in a sheet with its own address, and adding a Stage; then this Device's Appearance,
 * the plan's usage, the Design page and the Host's version. Sections are grouped by heading
 * and space, and rise in on the page's first draw (ticket 246). Changes reach Sessions opened
 * afterwards; running ones keep what they started with.
 */
export function SettingsPage({
  state,
  stageId,
}: {
  state: AppState;
  /** The Stage whose editor is open, from the address. */
  stageId?: string;
}) {
  const open = state.stages.find((s) => s.id === stageId);
  // The Stage last shown stays in the sheet while it closes, so it leaves whole.
  const shown = useRef<Stage>(undefined);
  const known = shown.current?.id === stageId;
  if (open) shown.current = open;
  // An address naming a Stage this page never had (an old link) shows the list.
  useEffect(() => {
    if (stageId !== undefined && !open && !known) replaceRoute({ page: "settings" });
  }, [stageId, open, known]);
  // The sections rise in once, as Settings is first drawn; a save, a refresh from the Host or
  // a Stage's editor opening and closing starts nothing (ticket 246).
  const firstDraw = useFirstDraw();
  return (
    <div className="flex h-full flex-col">
      <TopBar
        title="Settings"
        subtitle="k-factory"
        onBack={() => navigate({ page: "home" })}
      />
      <PageMain>
        <SettingsFirstDraw.Provider value={firstDraw}>
          <SettingsSection
            id="stages"
            step={0}
            title="Stages"
            description="Changes apply to Sessions opened from now on. Running Sessions keep what they started with."
          >
            <StageList stages={state.stages} />
            <AddStageForm />
          </SettingsSection>
          <SettingsSection
            id="flows"
            step={1}
            title="Flows"
            description="Each Flow's line on when to pick it, shown when an Idea starts."
          >
            <FlowLines flows={state.flows} />
          </SettingsSection>
          <AppearanceSection step={2} />
          <PlanUsageSection step={3} plan={state.plan} />
          <DesignSection step={4} />
          <VersionSection step={5} />
        </SettingsFirstDraw.Provider>
      </PageMain>
      <StageEditor
        stage={open ?? shown.current}
        stages={state.stages}
        open={open !== undefined}
        onClose={() => closeTo({ page: "settings" }, FROM_SETTINGS.from)}
      />
    </div>
  );
}

/** The Stages in Pipeline order, each a row that opens its editor (design language 2.4). */
function StageList({ stages }: { stages: Stage[] }) {
  return (
    <ol className="divide-y border-y" aria-label="Stages">
      {stages.map((stage) => {
        const route = { page: "settings", stageId: stage.id } as const;
        return (
          <li key={stage.id}>
            <Item asChild size="sm" className="rounded-none px-1">
              <a href={routePath(route)} onClick={followLink(route, FROM_SETTINGS)}>
                <ItemContent className="gap-0.5">
                  <ItemTitle className="text-base">{stage.name}</ItemTitle>
                  <ItemDescription>{stageSummary(stage)}</ItemDescription>
                </ItemContent>
              </a>
            </Item>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Each Flow's one line on when to pick it (ticket 253), edited where it stands and saved when
 * the field is left (design language 3.5).
 */
function FlowLines({ flows }: { flows: Flow[] }) {
  return (
    <FieldGroup>
      {flows.map((flow) => (
        <SavedTextField
          key={flow.id}
          id={`flow-line-${flow.id}`}
          label={
            <>
              <FlowDot color={flow.color} />
              {flow.name}
            </>
          }
          at={{ on: "flow", id: flow.id, field: "description" }}
          saved={flow.description}
        />
      ))}
    </FieldGroup>
  );
}

/** A Stage's row line: its Session policy and the model it opens Sessions with. */
function stageSummary(stage: Stage): string {
  return `${SESSION_POLICY_LABELS[stage.policy]} · Model: ${stage.launch.model}`;
}

/**
 * The plan's usage, account-wide (ticket 168): both windows with their reset times, and how
 * old the reading is. Before any reading, or on a plan with no limits, it says why it is empty.
 */
function PlanUsageSection({ step, plan }: { step: number; plan: AppState["plan"] }) {
  const now = usePlanNow(plan);
  const empty = now.fiveHour === null && now.sevenDay === null && now.limited === null;
  return (
    <SettingsSection id="plan-usage" step={step} title="Plan usage">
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
function DesignSection({ step }: { step: number }) {
  return (
    <SettingsSection
      id="design"
      step={step}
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
function VersionSection({ step }: { step: number }) {
  const [version, setVersion] = useState<VersionInfo>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    api.version().then(setVersion, (caught) => setError((caught as Error).message));
  }, []);
  // From Home's failed-Update notice, Settings opens at the Version (ticket 176), once it says
  // how the last Update went; the scroll glides unless motion is reduced.
  const known = version !== undefined || error !== undefined;
  useEffect(() => {
    if (!known || window.history.state?.section !== TO_VERSION.section) return;
    document
      .getElementById("version")
      ?.closest("section")
      ?.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
  }, [known]);
  return (
    <SettingsSection id="version" step={step} title="Version" className="grid gap-1">
      {/* A page notice, since reading the version isn't something the Owner did (3.10). */}
      {error && (
        <Alert variant="destructive" role="alert">
          <CircleAlert />
          <AlertTitle>Can't read the version</AlertTitle>
          <AlertDescription>{error}. Reload Settings to try again.</AlertDescription>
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
    <form onSubmit={submit} className="mt-3">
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
