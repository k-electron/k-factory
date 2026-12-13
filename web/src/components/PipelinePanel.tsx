import type { ReactNode } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { AppState } from "../api";
import { useIsWide } from "../hooks";
import { Pipeline } from "./Pipeline";

/**
 * A Session's page with its Workspace's Pipeline beside it on a wide screen (#59, #70), and alone
 * otherwise. The tree is the same either way, so `children` (a terminal) is never remounted
 * under the xterm.js attached to it when the panel appears, as it can once the Session reaches
 * the state.
 */
export function WithPipelinePanel({
  state,
  workspaceId,
  currentIdeaId,
  children,
}: {
  state: AppState;
  /** The Workspace of the Session the page shows; undefined until the state has it. */
  workspaceId: string | undefined;
  /** The Idea whose Session it is; undefined for a Workspace Session (ADR 0031). */
  currentIdeaId: string | undefined;
  children: ReactNode;
}) {
  const wide = useIsWide();
  const workspace = state.workspaces.find((w) => w.id === workspaceId);
  return (
    <div className="flex h-dvh">
      {wide ? (
        // Its width is kept from the start, so the terminal beside it never narrows once the
        // state has the Session (ticket 189).
        <section aria-label="Pipeline" className="w-80 shrink-0 border-r bg-muted/20">
          {workspace ? (
            <ScrollArea className="h-full">
              <div className="p-3">
                <Pipeline
                  state={state}
                  workspace={workspace}
                  vertical
                  currentIdeaId={currentIdeaId}
                />
              </div>
            </ScrollArea>
          ) : null}
        </section>
      ) : null}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
