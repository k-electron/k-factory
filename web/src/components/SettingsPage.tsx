import { GripVertical, Plus } from "lucide-react";
import {
  type FormEvent,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { Flow, HostSettings } from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { type AppState, api, type Stage } from "../api";
import { useFirstDraw } from "../decoration";
import { useGlide } from "../glide";
import { useIsTouch } from "../hooks";
import {
  closeTo,
  followLink,
  navigate,
  replaceRoute,
  routePath,
  type SettingsTab,
  stepWithin,
  upTo,
} from "../route";
import { SESSION_POLICY_LABELS } from "../sessionPolicy";
import { rememberSettingsTab, settingsTabToOpen } from "../settingsTab";
import { AppearanceSection } from "./AppearanceSection";
import { Callout } from "./Callout";
import { FROM_SETTINGS } from "./DesignPage";
import { FlowDot } from "./FlowDot";
import { HostButton } from "./HostWait";
import { KeyboardSection } from "./KeyboardSection";
import { PageMain } from "./PageMain";
import { PlanUsageDetail, usePlanNow } from "./PlanMeter";
import { ReorderList } from "./ReorderList";
import { SavedTextField } from "./SavedTextField";
import { SettingsFirstDraw, SettingsSection } from "./SettingsSection";
import { StageEditor } from "./StageEditor";
import { TabUnderline } from "./TabUnderline";
import { TopBar } from "./TopBar";
import { VersionSection } from "./VersionSection";

/**
 * Settings (ticket 181) in two Tabs (ticket 359, Storyboards 16 and 17): **Pipeline**, its Stages
 * as a list, each row opening that Stage's editor in a sheet with its own address, adding a
 * Stage, and the Flows' lines; and **k-factory**, this Device's Appearance, the Host's version,
 * the plan's usage and the Design page. The tab is in the address; with none named, Settings
 * opens on the one this Device picked last and names it there. Sections are grouped by heading
 * and space, and rise in on the page's first draw only (ticket 246). Changes reach Sessions
 * opened afterwards; running ones keep what they started with.
 */
export function SettingsPage({
  state,
  stageId,
  tab,
}: {
  state: AppState;
  /** The Stage whose editor is open, from the address. */
  stageId?: string;
  /** The tab the address names. */
  tab?: SettingsTab;
}) {
  const open = state.stages.find((s) => s.id === stageId);
  // The Stage last shown stays in the sheet while it closes, so it leaves whole.
  const shown = useRef<Stage>(undefined);
  const known = shown.current?.id === stageId;
  if (open) shown.current = open;
  // A Stage's editor is over the Pipeline tab; otherwise the address's tab, or the Device's.
  const showing: SettingsTab =
    stageId !== undefined ? "pipeline" : (tab ?? settingsTabToOpen());
  // An address naming a Stage this page never had (an old link) shows the list.
  useEffect(() => {
    if (stageId !== undefined && !open && !known)
      replaceRoute({ page: "settings", tab: "pipeline" });
  }, [stageId, open, known]);
  // An address that names no tab takes the one shown, so Back to it shows the same tab.
  useEffect(() => {
    if (stageId === undefined && tab === undefined)
      replaceRoute({ page: "settings", tab: showing });
  }, [stageId, tab, showing]);
  // The sections rise in once, as Settings is first drawn; a save, a refresh from the Host, a
  // tab picked or a Stage's editor opening and closing starts nothing (ticket 246).
  const firstDraw = useFirstDraw();
  // A coarse pointer has no Keyboard section, so the sections below it rise a step sooner: the
  // steps count only what is drawn (ticket 186).
  const keys = useIsTouch() ? 0 : 1;
  const pick = (value: string) => {
    if (value !== "pipeline" && value !== "k-factory") return;
    rememberSettingsTab(value);
    // A step of Settings' own, so the phone's Back returns to the tab before (3.1).
    stepWithin({ page: "settings", tab: value });
  };
  return (
    <div className="flex h-full flex-col">
      <TopBar
        title="Settings"
        subtitle="k-factory"
        onBack={() => upTo({ page: "home" })}
      />
      <PageMain>
        <SettingsFirstDraw.Provider value={firstDraw}>
          <Tabs
            value={showing}
            onValueChange={pick}
            className="mx-auto w-full max-w-2xl gap-5"
          >
            <SettingsTabs />
            <SettingsPanel value="pipeline">
              <PipelineGlides>
                <SettingsSection
                  id="stages"
                  step={0}
                  title="Stages"
                  description="Changes apply to Sessions opened from now on. Running Sessions keep what they started with."
                >
                  <StageList stages={state.stages} />
                  <div data-glide="add-stage">
                    <AddStageForm />
                  </div>
                </SettingsSection>
                <SettingsSection
                  id="flows"
                  glide="flows"
                  step={1}
                  title="Flows"
                  description="Each Flow's line on when to pick it, shown when an Idea starts."
                >
                  <FlowLines flows={state.flows} />
                </SettingsSection>
              </PipelineGlides>
            </SettingsPanel>
            <SettingsPanel value="k-factory">
              <AppearanceSection step={0} />
              {keys > 0 && <KeyboardSection step={1} />}
              <VersionSection step={1 + keys} />
              {/* Design before Plan usage, so its Button is in an iPhone's first screen however
                  tall Plan usage's meters and switch grow (issue 685). */}
              <DesignSection step={2 + keys} />
              <PlanUsageSection
                step={3 + keys}
                plan={state.plan}
                carryOn={state.settings.carryOnAfterLimit}
              />
              <SessionsSection
                step={4 + keys}
                carryOn={state.settings.carryOnAfterStop}
              />
            </SettingsPanel>
          </Tabs>
        </SettingsFirstDraw.Provider>
      </PageMain>
      <StageEditor
        stage={open ?? shown.current}
        stages={state.stages}
        open={open !== undefined}
        onClose={() => closeTo({ page: "settings", tab: "pipeline" }, FROM_SETTINGS.from)}
      />
    </div>
  );
}

/**
 * Settings' two line Tabs (design language 2.3: sibling sections of different content, fixed,
 * fitting the phone). The picked one is Selected, never raised: its text in `foreground` and the
 * one underline, which slides to it at `open` (3.12 allows it on Settings' Tabs).
 */
function SettingsTabs() {
  const list = useRef<HTMLDivElement>(null);
  return (
    <TabsList
      ref={list}
      aria-label="Settings"
      variant="line"
      className="relative h-auto w-full justify-start border-b"
    >
      {(["pipeline", "k-factory"] as const).map((value) => (
        <TabsTrigger
          key={value}
          value={value}
          // Each tab's own underline shows only under reduced motion, cross-fading; otherwise
          // the one underline below slides between them.
          className="flex-none px-3 pointer-coarse:min-h-11 group-data-[orientation=horizontal]/tabs:after:bottom-[-3px] motion-safe:after:hidden motion-reduce:after:duration-(--motion-close-duration)"
        >
          {value === "pipeline" ? "Pipeline" : "k-factory"}
        </TabsTrigger>
      ))}
      <TabUnderline list={list} colour="var(--foreground)" />
    </TabsList>
  );
}

/**
 * One tab's sections. A tab picked fades its panel in at `open`, by opacity alone, so nothing
 * around it moves (1.6 rules 1 and 3); on the page's first draw its sections rise instead.
 */
function SettingsPanel({ value, children }: { value: SettingsTab; children: ReactNode }) {
  const rising = useContext(SettingsFirstDraw);
  return (
    <TabsContent
      value={value}
      className={cn(
        "grid",
        !rising &&
          "animate-in fade-in-0 duration-(--motion-open-duration) ease-(--motion-open-easing)",
      )}
    >
      {children}
    </TabsContent>
  );
}

/**
 * The Pipeline tab's lists glide (ticket 192, design language 1.6 rule 4): a Stage moved in its
 * editor slides to its new row behind the sheet, one added or removed fades, and what sits
 * below follows by transform, so nothing shifts.
 */
function PipelineGlides({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  // While the sections rise on the page's first draw, their rise is the motion: a glide then
  // would take the rise's own offset for a move.
  const rising = useContext(SettingsFirstDraw);
  useGlide(root, { off: rising });
  return (
    <div ref={root} className="grid">
      {children}
    </div>
  );
}

/**
 * The Stages in Pipeline order, each a row that opens its editor (design language 2.4), with a
 * handle before it that drags it to another place (ticket 264).
 */
function StageList({ stages }: { stages: Stage[] }) {
  return (
    <ReorderList
      items={stages}
      label="Stages"
      listGlide="stages"
      className="divide-y border-y"
      itemClassName="flex items-center gap-1"
      glide={(stage) => `stage:${stage.id}`}
      save={(order) => api.reorderStages(order)}
      row={(stage, handle) => {
        const route = { page: "settings", stageId: stage.id } as const;
        return (
          <>
            {handle}
            <Item asChild size="sm" className="min-w-0 flex-1 rounded-none px-1">
              <a href={routePath(route)} onClick={followLink(route, FROM_SETTINGS)}>
                <StageRowText stage={stage} />
              </a>
            </Item>
          </>
        );
      }}
      lifted={(stage) => (
        <Item size="sm" className="flex-nowrap gap-1 px-1">
          <GripVertical className="mx-3 size-4 shrink-0 text-muted-foreground" />
          <StageRowText stage={stage} />
        </Item>
      )}
    />
  );
}

/** A Stage row's words: its name, and its Session policy and model under it. */
function StageRowText({ stage }: { stage: Stage }) {
  return (
    <ItemContent className="gap-0.5">
      <ItemTitle className="text-base">{stage.name}</ItemTitle>
      <ItemDescription>{stageSummary(stage)}</ItemDescription>
    </ItemContent>
  );
}

/**
 * Each Flow's one line on when to pick it, its driver (ticket 253, ADR 0072), labelled so,
 * edited where it stands and saved when the field is left (design language 3.5).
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
              <span className="font-normal text-muted-foreground">· When to pick it</span>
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
function PlanUsageSection({
  step,
  plan,
  carryOn,
}: {
  step: number;
  plan: AppState["plan"];
  carryOn: boolean;
}) {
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
      <CarryOnAfterLimitSwitch on={carryOn} />
    </SettingsSection>
  );
}

/**
 * Whether a Session the plan's limit stopped carries on by itself once the limit resets (ticket
 * 656, ADR 0062).
 */
function CarryOnAfterLimitSwitch({ on }: { on: boolean }) {
  return (
    <HostSettingSwitch
      setting="carryOnAfterLimit"
      id="carry-on-after-limit"
      className="mt-4"
      on={on}
      label="Carry on after the plan's limit"
      description={`Once the limit resets, a Session it stopped is sent "The plan's limit has reset. Carry on where you stopped." Off, it waits for you.`}
    />
  );
}

/** What k-factory does with a Session that stops by itself (ADR 0068). */
function SessionsSection({ step, carryOn }: { step: number; carryOn: boolean }) {
  return (
    <SettingsSection id="sessions" step={step} title="Sessions">
      <HostSettingSwitch
        setting="carryOnAfterStop"
        id="carry-on-after-stop"
        on={carryOn}
        label="Carry on after a Session stops"
        description="When Claude Code crashes or the Host starts again, a Session that was running carries on in its conversation. One that was at work is sent the Carry on Prompt. Off, it waits for you."
      />
    </SettingsSection>
  );
}

/**
 * One of the Host's own settings, on or off, that applies at once: it shows the Owner's choice
 * while the Host saves it.
 */
function HostSettingSwitch({
  setting,
  id,
  on,
  label,
  description,
  className,
}: {
  setting: keyof HostSettings;
  id: string;
  on: boolean;
  label: string;
  description: string;
  className?: string;
}) {
  const saving = useAction();
  const [asked, setAsked] = useState<boolean>();
  useEffect(() => {
    if (asked === on) setAsked(undefined);
  }, [asked, on]);
  const change = async (checked: boolean) => {
    setAsked(checked);
    if (!(await saving.run(() => api.setSettings({ [setting]: checked })))) {
      setAsked(undefined);
    }
  };
  return (
    <Field orientation="horizontal" className={className}>
      <Callout error={saving.error}>
        <Switch
          id={id}
          className="pointer-coarse:my-2.5"
          checked={asked ?? on}
          onCheckedChange={(checked) => void change(checked)}
        />
      </Callout>
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <FieldDescription>{description}</FieldDescription>
      </FieldContent>
    </Field>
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
                placeholder="Security review"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Callout>
            {/* Outline: the Pipeline tab is for going into a Stage, so it has no default (3.4). */}
            <HostButton
              type="submit"
              variant="outline"
              className="pointer-coarse:h-11"
              disabled={name.trim() === ""}
            >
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
