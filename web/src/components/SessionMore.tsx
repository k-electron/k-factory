import { Ellipsis, LifeBuoy, Plus, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAction } from "../action";
import type { Workspace } from "../api";
import { pressHandlers } from "../decoration";
import { useSpinnerDue } from "../hooks";
import { swallowNextClick } from "../menuClick";
import { navigate } from "../route";
import { useShortcut } from "../useShortcut";
import { Callout } from "./Callout";
import { CaptureDialog, useCaptureStep } from "./CaptureDialog";
import { useHostWait, WaitingIcon, WaitingWords } from "./HostWait";

/**
 * The Session page's More (Storyboard 2's TopBar, Storyboards 11, 12 and 20): the Session's other
 * actions, behind a ghost icon, since Send stays the page's one default. Add Idea… opens the
 * capture on the Session's own Workspace (ticket 434); Recover… goes to its Idea's Recover pane,
 * and Back returns here (Storyboard 12); and under a separator, in danger text, Close Session
 * (ticket 263), which asks nothing, since Carry on undoes it, and lands where Up goes. A failed
 * Close Session says why at More, and the page stays (design language 3.10); while it is on its
 * way, More is off and, after a second, its icon is the Spinner, since the menu closes on select
 * (3.4, ticket 840); while the Host can't be reached it is off and says so (ADR 0041). A Workspace Session has no Idea, so no
 * Recover…. The menu floats at `shadow-floating`, on `shade-raised` in dark, as every
 * DropdownMenu does.
 */
export function SessionMore({
  workspaces,
  workspaceId,
  stop,
  ideaId,
  onClosed,
}: {
  workspaces: readonly Workspace[];
  workspaceId: string;
  /** Closes the Session; its page knows it closed it, so no ended notice flashes in. */
  stop: () => Promise<void>;
  ideaId?: string;
  /** Where closing lands: the Session's parent place, as Up. */
  onClosed: () => void;
}) {
  const capturing = useCaptureStep();
  // C opens the capture on a fine pointer's keyboard (ticket 186).
  const captureKey = useShortcut("capture", capturing.show);
  const closing = useAction();
  const host = useHostWait();
  const spinning = useSpinnerDue(closing.busy);
  const close = async () => {
    if (await closing.run(stop)) onClosed();
  };
  const row = "pointer-coarse:min-h-11";
  return (
    <>
      {/* A tap outside only closes it and presses nothing under it (Storyboard 11, step 2). */}
      <DropdownMenu>
        <Callout error={closing.error}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="More"
              className="decor-press pointer-coarse:size-11"
              disabled={closing.busy}
              aria-busy={closing.busy || undefined}
              {...pressHandlers}
            >
              <WaitingIcon waits={false} spinning={spinning}>
                <Ellipsis />
              </WaitingIcon>
            </Button>
          </DropdownMenuTrigger>
        </Callout>
        <DropdownMenuContent align="end" onPointerDownOutside={swallowNextClick}>
          <DropdownMenuItem
            className={row}
            aria-keyshortcuts={captureKey}
            onSelect={capturing.show}
          >
            <Plus />
            Add Idea…
          </DropdownMenuItem>
          {ideaId ? (
            <DropdownMenuItem
              className={row}
              onSelect={() =>
                navigate({ page: "workspace", workspaceId, ideaId, pane: "recover" })
              }
            >
              <LifeBuoy />
              Recover…
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            // Two lines while it waits, its words risen over "Waits for the Host" (ticket 215).
            className={`relative min-h-9 ${row}`}
            disabled={host.waits || closing.busy}
            aria-describedby={host.describedBy}
            onSelect={() => void close()}
          >
            <WaitingWords waits={host.waits} lineId={host.lineId} start>
              <Square className="text-status-danger" />
              Close Session
            </WaitingWords>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CaptureDialog workspaces={workspaces} workspaceId={workspaceId} />
    </>
  );
}
