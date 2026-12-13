import { useState } from "react";
import { closeTo, navigate, type Route, replaceRoute, upTo } from "./route";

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
}

/** The history entry of a sheet opened from the board, as an Idea's or Workspace settings. */
export const FROM_BOARD = { from: "board" } as const;

/**
 * The Recover entry's mark: opened from the Idea's details, and whether those were opened from
 * the board, so closing the whole sheet goes back past both.
 */
type FromIdea = { from: "idea"; board: boolean };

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
    // In place of this sheet's entry, its mark kept, so Close and Back still go to the board
    // (ticket 455; ticket 403 gives a child's sheet an entry of its own).
    openInPlace: (id) => replaceRoute({ ...board, ideaId: id }, window.history.state),
    close: () => {
      const mark = window.history.state as typeof FROM_BOARD | FromIdea | null;
      if (mark?.from === "board") window.history.back();
      else if (mark?.from === "idea" && mark.board) window.history.go(-2);
      else upTo(board);
    },
    recover: (on) => {
      if (!ideaId) return;
      if (on) {
        const mark: FromIdea = {
          from: "idea",
          board: window.history.state?.from === FROM_BOARD.from,
        };
        navigate({ ...board, ideaId, pane: "recover" }, mark);
      } else closeTo({ ...board, ideaId }, "idea");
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
    openInPlace: (id) => {
      setRecovering(false);
      setIdeaId(id);
    },
    close: () => setIdeaId(undefined),
    recover: setRecovering,
  };
}
