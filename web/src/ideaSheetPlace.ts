import { useState } from "react";
import { changeSheet } from "./pageTransition.ts";
import { closeTo, goBack, navigate, type Route, upTo, whenBackLands } from "./route";

/**
 * Where an Idea's sheet is open, and the steps in and out of it: the Idea's details, then its
 * Recover pane in their place (ADR 0033). On the board the sheet and the pane each have an
 * address, so the phone's Back steps out of Recover to the details and then closes the sheet,
 * as the pane's arrow and the sheet's Close do (ticket 267, design language 3.1). Beside a
 * terminal, whose page is the Session's address, they stay the panel's own.
 */
export interface IdeaSheetPlace {
  ideaId: string | undefined;
  recovering: boolean;
  open: (ideaId: string) => void;
  /** Shows another Idea's sheet in this one's place, as a Child Idea's from its parent's. */
  openInPlace: (ideaId: string) => void;
  close: () => void;
  /** Steps into Recover, or back out of it to the Idea's details. */
  recover: (on: boolean) => void;
  /** Whether the sheet arrives with its page, which is still crossing over (ticket 600). */
  framed?: boolean;
}

/** The history entry of a sheet opened from the board, as an Idea's or Workspace settings. */
export const FROM_BOARD = { from: "board" } as const;

/**
 * The mark of an entry stepped to within the sheet: Recover from the Idea's details ("idea"), or
 * a Child Idea's sheet from its parent's ("parent", ticket 403). `toBoard` counts the entries back
 * to the board the sheet was opened from, 0 where it wasn't, so closing the whole sheet goes back
 * past them all.
 */
type WithinSheet = { from: "idea" | "parent"; toBoard: number };

/** How many entries back the board is from the sheet's current entry, 0 where it isn't there. */
function entriesToBoard(): number {
  const mark = window.history.state as typeof FROM_BOARD | WithinSheet | null;
  if (mark?.from === FROM_BOARD.from) return 1;
  if (mark?.from !== "idea" && mark?.from !== "parent") return 0;
  return typeof mark.toBoard === "number" && mark.toBoard > 0 ? mark.toBoard : 0;
}

/** The mark of an entry stepped to from the current one within the sheet. */
function markWithinSheet(from: WithinSheet["from"]): WithinSheet {
  const back = entriesToBoard();
  return { from, toBoard: back > 0 ? back + 1 : 0 };
}

/**
 * The Idea sheet on a Workspace's board, kept in its address under the board's own, with the
 * Flow tab it shows (ticket 401).
 */
export function addressedIdeaSheet(
  board: Extract<Route, { page: "workspace" }>,
  ideaId: string | undefined,
  pane: "recover" | undefined,
): IdeaSheetPlace {
  return {
    ideaId,
    recovering: ideaId !== undefined && pane === "recover",
    open: (id) => navigate({ ...board, ideaId: id }, FROM_BOARD),
    // A step of its own, so Back returns to the parent's sheet (ticket 403, Storyboard 8).
    openInPlace: (id) => navigate({ ...board, ideaId: id }, markWithinSheet("parent")),
    // What it reads of history waits for a Back already on its way, as a second Close's would.
    close: () =>
      whenBackLands(() => {
        const back = entriesToBoard();
        if (back > 0) goBack(back);
        else upTo(board);
      }),
    recover: (on) => {
      if (!ideaId) return;
      if (on) navigate({ ...board, ideaId, pane: "recover" }, markWithinSheet("idea"));
      else closeTo({ ...board, ideaId }, "idea");
    },
  };
}

/** The mark of a past conversation's page opened from Recover, whose Up goes back to it. */
export const FROM_RECOVER = { from: "recover" } as const;

/** The Idea sheet in a panel beside a terminal, held in the panel. */
export function useLocalIdeaSheet(): IdeaSheetPlace {
  const [ideaId, setIdeaId] = useState<string>();
  const [recovering, setRecovering] = useState(false);
  return {
    ideaId,
    recovering,
    open: (id) => {
      setRecovering(false);
      setIdeaId(id);
    },
    // What the sheet shows in its place slides inside it, as the board's sheet does (ticket 468).
    openInPlace: (id) =>
      changeSheet(() => {
        setRecovering(false);
        setIdeaId(id);
      }, "forward"),
    close: () => setIdeaId(undefined),
    recover: (on) => changeSheet(() => setRecovering(on), on ? "forward" : "back"),
  };
}
