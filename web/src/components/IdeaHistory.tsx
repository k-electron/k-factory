import { RotateCcw, Square, SquareTerminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import type { Move, Session, SessionOpen } from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { timeWords } from "../ago";
import { type AppState, api } from "../api";
import { canCarryOn } from "../carryOn";
import {
  carriedOnAfterLimitWords,
  carriedOnByItselfWords,
  endingWords,
  GAVE_UP_WORDS,
  NOT_FOUND_WORDS,
  useCarryOn,
} from "../ending";
import { moveLabel, placeLabel } from "../place";
import { navigate } from "../route";
import { statusOf } from "../status";
import { Callout } from "./Callout";
import { ContextFill } from "./ContextMeter";
import { GroupLabel } from "./GroupLabel";
import { HostButton } from "./HostWait";
import { ListRow } from "./ListRow";
import { StatusBadge } from "./StatusBadge";

/** Where the Idea has been: its Moves and Session opens, newest last. */
export function History({
  moves,
  opens,
  sessions,
  latest,
  stages,
}: {
  moves: Move[];
  opens: SessionOpen[];
  sessions: Session[];
  /** The Idea's latest Session, whose controls are on its row at the top, not here. */
  latest: string | undefined;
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
  const firstOpen = new Map(
    [...opens].reverse().map((open) => [open.sessionId, open.id]),
  );
  return (
    <section className="grid gap-2" aria-label="History">
      <GroupLabel heading>History</GroupLabel>
      <ItemGroup>
        {events.map((event) =>
          "move" in event ? (
            <ListRow key={event.move.id}>
              <ItemContent className="min-w-0">
                <ItemTitle className="block truncate">
                  {moveLabel(stages, event.move)}
                </ItemTitle>
              </ItemContent>
              <ItemActions>
                <When at={event.at} />
              </ItemActions>
            </ListRow>
          ) : (
            <SessionItem
              key={event.open.id}
              open={event.open}
              session={sessions.find((s) => s.id === event.open.sessionId)}
              newest={newestOpen.get(event.open.sessionId) === event.open.id}
              controls={event.open.sessionId !== latest}
              first={firstOpen.get(event.open.sessionId) === event.open.id}
              stages={stages}
            />
          ),
        )}
      </ItemGroup>
    </section>
  );
}

/** A History row's time, relative within a day, then the date and time (issue 380). */
function When({ at }: { at: number }) {
  return (
    <time
      className="shrink-0 text-muted-foreground text-xs"
      dateTime={new Date(at).toISOString()}
    >
      {timeWords(at, Date.now())}
    </time>
  );
}

/** Carry on, on a stopped Session's row: a new Session where it left off, opened (ticket 149). */
function CarryOnButton({ carrying }: { carrying: ReturnType<typeof useCarryOn> }) {
  return (
    <Callout error={carrying.error}>
      <HostButton
        variant="ghost"
        size="icon"
        className="size-8"
        aria-label="Carry on"
        busy={carrying.busy}
        onClick={() => void carrying.carryOn()}
      >
        <RotateCcw />
      </HostButton>
    </Callout>
  );
}

/** A Session open in the History, with the Session's state and the controls it still has. */
function SessionItem({
  open,
  session,
  newest,
  controls,
  first,
  stages,
}: {
  open: SessionOpen;
  session: Session | undefined;
  /** Whether this is the Session's newest open, the one row that carries its notes and meter. */
  newest: boolean;
  /** Whether its controls show here: not for the latest Session, whose row has them (ticket 454). */
  controls: boolean;
  /** Whether this is the open that started the Session, which says how it started. */
  first: boolean;
  stages: AppState["stages"];
}) {
  const state = session?.state ?? "stopped";
  const carrying = useCarryOn(session?.id ?? "", { ideaId: session?.ideaId });
  const stopping = useAction();
  const why =
    newest && session?.ending && canCarryOn(session.ending)
      ? endingWords(session.ending)
      : "";
  return (
    <ListRow>
      <ItemContent className="min-w-0">
        {/* The Session's state trails its words, which are cut rather than push the sheet wider
            on a phone (tickets 341 and 836). */}
        <ItemTitle>
          <span className="min-w-0 truncate">
            Session at {placeLabel(stages, open.stageId)}
            {open.carriedOn ? ", carried on" : ""}
            {session ? ` · ${session.launch.model}` : ""}
          </span>
          <StatusBadge state={statusOf(session)} />
        </ItemTitle>
        {/* The time under the title, so the row's buttons keep their place at any hour. */}
        <When at={open.createdAt} />
        {first && session?.conversationNotFound ? (
          <p className="text-muted-foreground text-sm">{NOT_FOUND_WORDS}</p>
        ) : null}
        {why ? <p className="text-muted-foreground text-sm">{why}</p> : null}
        {newest && session && session.carriedOnByItselfAt !== null ? (
          <p className="text-muted-foreground text-sm">
            {carriedOnByItselfWords(session.carriedOnByItselfAt)}
          </p>
        ) : null}
        {newest && session?.gaveUpCarryingOn ? (
          <p className="text-muted-foreground text-sm">{GAVE_UP_WORDS}</p>
        ) : null}
        {newest && session && session.carriedOnAfterLimitAt !== null ? (
          <p className="text-muted-foreground text-sm">
            {carriedOnAfterLimitWords(session.carriedOnAfterLimitAt)}
          </p>
        ) : null}
        {session && newest && state === "running" ? (
          <ContextFill reading={session.context} />
        ) : null}
      </ItemContent>
      <ItemActions className="shrink-0">
        {session && newest && controls && canCarryOn(session.ending) ? (
          <CarryOnButton carrying={carrying} />
        ) : null}
        {session && newest && controls && state !== "stopped" ? (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label="Open Session"
              onClick={() =>
                navigate(
                  { page: "terminal", sessionId: session.id },
                  null,
                  session.ideaId ?? undefined,
                )
              }
            >
              <SquareTerminal />
            </Button>
            <Callout error={stopping.error}>
              <HostButton
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label="Close Session"
                busy={stopping.busy}
                onClick={() => void stopping.run(() => api.stopSession(session.id))}
              >
                <Square />
              </HostButton>
            </Callout>
          </>
        ) : null}
      </ItemActions>
    </ListRow>
  );
}
