import type { ReactNode } from "react";
import { usePanelRef } from "react-resizable-panels";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { AppState } from "../api";
import { useIsWide } from "../hooks";
import {
  PIPELINE_WIDTH_DEFAULT,
  PIPELINE_WIDTH_MAX,
  PIPELINE_WIDTH_MIN,
  pipelineWidth,
} from "../pipelineWidth";
import { Pipeline } from "./Pipeline";

/**
 * A Session's page with its Workspace's Pipeline beside it on a wide screen (#59, #70), and alone
 * otherwise. The tree is the same either way, so `children` (a terminal) is never remounted
 * under the xterm.js attached to it when the panel appears, as it can once the Session reaches
 * the state. A divider between them sizes the Pipeline, and this Device keeps the width
 * (ticket 72); the terminal refits to what is left.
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
  const panel = usePanelRef();
  return (
    <ResizablePanelGroup
      className="h-dvh"
      // A tablet held wide is touched: the divider takes a finger's 44 px (design language 1.4).
      resizeTargetMinimumSize={{ coarse: 44, fine: 10 }}
      onLayoutChanged={(_layout, { isUserInteraction }) => {
        // Only what the Owner set is kept: a window resized, or the panel's first layout, isn't.
        const size = panel.current?.getSize();
        if (isUserInteraction && size) pipelineWidth.set(Math.round(size.inPixels));
      }}
    >
      {wide ? (
        // Its width is kept from the start, so the terminal beside it never narrows once the
        // state has the Session (ticket 189); a wider window widens the terminal, not it.
        <ResizablePanel
          id="pipeline"
          panelRef={panel}
          defaultSize={pipelineWidth.get() ?? PIPELINE_WIDTH_DEFAULT}
          minSize={PIPELINE_WIDTH_MIN}
          maxSize={PIPELINE_WIDTH_MAX}
          groupResizeBehavior="preserve-pixel-size"
        >
          <section aria-label="Pipeline" className="h-full bg-muted/20">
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
        </ResizablePanel>
      ) : null}
      {wide ? (
        <ResizableHandle withHandle disableDoubleClick aria-label="Pipeline width" />
      ) : null}
      <ResizablePanel id="session" className="min-w-0">
        {children}
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
