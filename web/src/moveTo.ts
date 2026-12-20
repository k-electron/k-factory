import type { Flow, Idea, Stage } from "../../src/shared/api.ts";
import { DONE, IDEA_QUEUE } from "./place.ts";

/** A Flow as Move to names it: its name and its colour dot. */
type FlowName = Pick<Flow, "name" | "color">;

/** One place in Move to, or one of the Stage's remaining Routes. */
export interface MoveToItem {
  /** Unique in the list. */
  key: string;
  /** A Route's key, or a place: a Stage's id, the Idea queue or Done. */
  value: string;
  kind: "route" | "place";
  label: string;
  /** Where a named Route goes; undefined when its label already says it. */
  targetLabel?: string;
  /** The Flow a Move onto this Stage puts the Idea on, named where it isn't the Idea's own. */
  flow?: FlowName;
  /** What picking it does, in the item's quiet line (design language §2, "A pick that acts"). */
  note: string;
}

export interface MoveToGroup {
  key: string;
  /** The group's heading; none for the Idea queue and Done at the foot. */
  heading?: string;
  /** The Flow whose Stops the group lists, its dot beside the heading. */
  flow?: FlowName;
  items: MoveToItem[];
}

/** One of the Stage's Routes that doesn't show as a Button, as Move to lists it. */
interface MoveToRoute {
  key: string;
  label: string;
  targetLabel?: string;
  /** The Stage it goes to, or null for Done. */
  toStageId: string | null;
  /** Why to take it, in one line (ADR 0072). */
  reason?: string;
  suggested?: boolean;
}

const OPENS = "Opens a Session";
const CONTINUES = "Continues the running Session";
const COMPACTS = "Compacts, then continues the running Session";
const FINISHES = "Finishes the Idea";

/**
 * A Route's reason, as its quiet line starts (ADR 0072): "Suggested: " before it on the suggested
 * one, "Suggested. " alone where that one has none, and nothing for a Route with neither.
 */
function why({ reason, suggested }: Pick<MoveToRoute, "reason" | "suggested">): string {
  if (suggested) return reason ? `Suggested: ${reason}. ` : "Suggested. ";
  return reason ? `${reason}. ` : "";
}

/**
 * Where Move to can take `idea` (ticket 254, Storyboard 6 step 2), grouped so a switch of Flow is
 * never a surprise: the Stage's Routes that don't show as Buttons; the Idea's own Flow's Stops in
 * order; every other Stage, naming the Flow a Move puts it on (the first Flow through it,
 * GLOSSARY Move); then the Idea queue and, off the Idea queue, Done. An Idea on no Flow has one
 * group of every Stage, each naming its Flow. `continues` says whether a Move onto a Stage would
 * carry on a running Session, and `compacts` whether it compacts that conversation first.
 */
export function moveToGroups(
  idea: Idea,
  stages: readonly Stage[],
  flows: readonly Flow[],
  {
    routes,
    continues,
    compacts = () => false,
  }: {
    routes: readonly MoveToRoute[];
    continues: (stageId: string) => boolean;
    /** Whether that Move compacts the conversation first (ticket 658). */
    compacts?: (stageId: string) => boolean;
  },
): MoveToGroup[] {
  const opensAt = (stageId: string) =>
    !continues(stageId) ? OPENS : compacts(stageId) ? COMPACTS : CONTINUES;
  const groups: MoveToGroup[] = [];
  const from = stages.find((each) => each.id === idea.stageId);
  if (from && routes.length > 0) {
    groups.push({
      key: "routes",
      heading: `Routes from ${from.name}`,
      items: routes.map((route) => ({
        key: `route:${route.key}`,
        value: route.key,
        kind: "route",
        label: route.label,
        targetLabel: route.targetLabel,
        note:
          why(route) + (route.toStageId === null ? FINISHES : opensAt(route.toStageId)),
      })),
    });
  }
  const stageItem = (stage: Stage, flow?: FlowName): MoveToItem => ({
    key: stage.id,
    value: stage.id,
    kind: "place",
    label: stage.name,
    flow,
    note: opensAt(stage.id),
  });
  const firstFlowThrough = (stageId: string) =>
    flows.find((each) => each.stageIds.includes(stageId));
  const own = flows.find((each) => each.id === idea.flowId);
  if (own) {
    const onIt = own.stageIds.flatMap((id) => stages.filter((each) => each.id === id));
    groups.push({
      key: "own",
      heading: `On ${own.name}`,
      flow: own,
      items: onIt.map((each) => stageItem(each)),
    });
    const others = stages.filter((each) => !own.stageIds.includes(each.id));
    if (others.length > 0) {
      groups.push({
        key: "others",
        heading: "Other Flows",
        items: others.map((each) => stageItem(each, firstFlowThrough(each.id))),
      });
    }
  } else if (stages.length > 0) {
    groups.push({
      key: "stages",
      heading: "Stages",
      items: stages.map((each) => stageItem(each, firstFlowThrough(each.id))),
    });
  }
  const off: MoveToItem[] = [
    {
      key: IDEA_QUEUE,
      value: IDEA_QUEUE,
      kind: "place",
      label: "Idea queue",
      note: "Back off the Pipeline",
    },
  ];
  // An Idea in the Idea queue can't be finished.
  if (idea.stageId !== null || idea.doneAt !== null) {
    off.push({ key: DONE, value: DONE, kind: "place", label: "Done", note: FINISHES });
  }
  groups.push({ key: "off", items: off });
  return groups;
}
