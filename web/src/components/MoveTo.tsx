import { useId } from "react";
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxValue,
} from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import type { Flow, Session, Stage } from "../../../src/shared/api.ts";
import type { useFailureAt } from "../action";
import type { Idea } from "../api";
import { compactsFirst, type MoveOffer, moveIdeaTo } from "../move";
import { type MoveToGroup, type MoveToItem, moveToGroups } from "../moveTo";
import { pickerValueOf, toStageId } from "../place";
import { Callout } from "./Callout";
import { useConfirmFinish } from "./FinishConfirmation";
import { FlowDot } from "./FlowDot";
import { HostComboboxTrigger } from "./HostWait";

/**
 * Move to (ticket 254, Storyboard 6 step 2): the Idea moves to any place from one Combobox,
 * grouped by its Flow so a switch of Flow is never a surprise. Picking an item is the Move, with
 * no verb Button beside it (design language §2, "A pick that acts"), and each item's quiet line
 * says what it does. The Routes that don't show as Buttons lead the list. A failed Move says why
 * at the trigger (ADR 0032).
 */
export function MoveTo({
  idea,
  stages,
  flows,
  routes,
  continuedAt,
  moving,
  disabled,
}: {
  idea: Idea;
  stages: Stage[];
  flows: Flow[];
  /** The Stage's Routes that don't show as Buttons. */
  routes: readonly MoveOffer[];
  /**
   * The running Session a Move onto the Stage would carry on, if any: its fill decides whether
   * the Move compacts it first (ticket 658).
   */
  continuedAt: (stageId: string) => Session | undefined;
  /** The sheet's Moves, so one runs at a time and each failure shows at its own control. */
  moving: ReturnType<typeof useFailureAt>;
  disabled: boolean;
}) {
  const confirmFinish = useConfirmFinish();
  const id = useId();
  const descriptionId = useId();
  const picking = moving.at("picker");
  const groups = moveToGroups(idea, stages, flows, {
    routes: routes.map((route) => ({
      key: route.key,
      label: route.label,
      targetLabel: route.targetLabel,
      toStageId: route.toStageId ?? null,
      reason: route.reason,
      suggested: route.suggested,
    })),
    continues: (stageId) => continuedAt(stageId) !== undefined,
    compacts: (stageId) => compactsFirst(continuedAt(stageId)),
  });
  const here = pickerValueOf(idea);
  const current = groups
    .flatMap((group) => group.items)
    .find((item) => item.kind === "place" && item.value === here);
  const take = (item: MoveToItem) => {
    if (item.kind === "route") {
      const route = routes.find((each) => each.key === item.value);
      const to = route?.toStageId;
      return route?.take({ compactFirst: to ? compactsFirst(continuedAt(to)) : false });
    }
    const to = toStageId(item.value);
    return moveIdeaTo(idea, item.value, confirmFinish, {
      compactFirst: to ? compactsFirst(continuedAt(to)) : false,
    });
  };
  return (
    <Field>
      <FieldLabel htmlFor={id}>Move to</FieldLabel>
      <Combobox<MoveToItem>
        items={groups}
        value={current ?? null}
        onValueChange={(item) => {
          if (!item || item.key === current?.key) return;
          picking.attempt(take(item) ?? Promise.resolve());
        }}
        itemToStringLabel={searchWords}
        isItemEqualToValue={(item, value) => item.key === value.key}
        disabled={disabled || moving.busy}
      >
        <Callout error={picking.error}>
          <HostComboboxTrigger
            id={id}
            className="w-full"
            busy={picking.busy}
            aria-label="Move to: moves the Idea"
            aria-describedby={descriptionId}
          >
            <ComboboxValue>
              {(item: MoveToItem | null) => item?.label ?? "A removed Stage"}
            </ComboboxValue>
          </HostComboboxTrigger>
        </Callout>
        <span id={descriptionId} className="sr-only">
          A Stage opens or carries on its Session
        </span>
        <ComboboxContent aria-label="Places to move the Idea to">
          <ComboboxInput placeholder="Filter" aria-label="Filter" />
          <ComboboxEmpty>No place matches</ComboboxEmpty>
          <ComboboxList>
            {(group: MoveToGroup) => (
              <ComboboxGroup key={group.key} items={group.items}>
                {group.heading ? (
                  <ComboboxLabel className="flex items-center gap-2">
                    {group.flow ? <FlowDot color={group.flow.color} /> : null}
                    {group.heading}
                  </ComboboxLabel>
                ) : null}
                <ComboboxCollection>
                  {(item: MoveToItem) => <MoveToRow key={item.key} item={item} />}
                </ComboboxCollection>
              </ComboboxGroup>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </Field>
  );
}

/** What the filter matches: an item's name, where a Route goes and the Flow it puts it on. */
function searchWords(item: MoveToItem): string {
  return [item.label, item.targetLabel, item.flow?.name].filter(Boolean).join(" ");
}

/**
 * One item: its name, read as the option's name, and the Flow it goes onto and what picking it
 * does in quieter words under it, read as its description.
 */
function MoveToRow({ item }: { item: MoveToItem }) {
  const noteId = useId();
  const name = item.targetLabel ? `${item.label} → ${item.targetLabel}` : item.label;
  return (
    <ComboboxItem
      value={item}
      aria-label={name}
      aria-describedby={noteId}
      className="whitespace-normal py-2 pointer-coarse:min-h-11"
    >
      <span className="grid gap-0.5">
        <span className="flex flex-wrap items-center gap-x-2">
          {name}
          {item.flow ? (
            <span className="flex items-center gap-1.5 text-muted-foreground text-xs">
              <FlowDot color={item.flow.color} />
              {item.flow.name}
            </span>
          ) : null}
        </span>
        <span id={noteId} className="text-muted-foreground text-xs">
          {item.flow ? `Onto ${item.flow.name}. ` : ""}
          {item.note}
        </span>
      </span>
    </ComboboxItem>
  );
}
