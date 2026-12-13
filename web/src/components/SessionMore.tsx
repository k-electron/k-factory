import { Ellipsis, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AppState } from "../api";
import { pressHandlers } from "../decoration";
import { CaptureDialog, useCaptureStep } from "./CaptureDialog";

/**
 * The Session page's More (Storyboard 2's TopBar, Storyboard 20 from a Session page): the
 * Session's other actions, behind a ghost icon, since Send stays the page's one default. Its first
 * row, Add Idea…, opens the capture on the Session's own Workspace (ticket 434); ticket 263 adds
 * Recover…, a separator and Close Session under it. The menu floats at `shadow-floating`, on
 * `shade-raised` in dark, as every DropdownMenu does.
 */
export function SessionMore({
  workspaces,
  workspaceId,
}: {
  workspaces: AppState["workspaces"];
  workspaceId: string;
}) {
  const capturing = useCaptureStep();
  return (
    <>
      {/* Not modal: the capture's Dialog opens from its row, and a modal menu would leave the
          page inert under it as it closes. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="More"
            className="decor-press pointer-coarse:size-11"
            {...pressHandlers}
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="pointer-coarse:min-h-11" onSelect={capturing.show}>
            <Plus />
            Add Idea…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CaptureDialog workspaces={workspaces} workspaceId={workspaceId} />
    </>
  );
}
