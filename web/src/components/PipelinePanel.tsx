import type { ReactNode } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { AppState, Idea } from "../api";
import { useIsWide } from "../hooks";
import { Pipeline } from "./Pipeline";
import { DrawnGraphPrototype } from "./prototype/DrawnGraph";
import { useVariant } from "./prototype/PrototypeSwitcher";

/**
 * A Session's page with its Workspace's Pipeline beside it on a wide screen (#59, #70), and alone
 * otherwise. The tree is the same either way, so `children` (a terminal) is never remounted
 * under the xterm.js attached to it when the panel appears, as it can once the Session reaches
 * the state.
 */
export function WithPipelinePanel({
  state,
  idea,
  children,
}: {
  state: AppState;
  /** The Idea whose Session the page shows; undefined until the state has it. */
  idea: Idea | undefined;
  children: ReactNode;
}) {
  const wide = useIsWide();
  const variant = useVariant();
  const workspace = state.workspaces.find((w) => w.id === idea?.workspaceId);
  return (
    <div className="flex h-dvh">
      {wide && workspace ? (
        <section aria-label="Pipeline" className="w-80 shrink-0 border-r bg-muted/20">
          <ScrollArea className="h-full">
            <div className="p-3">
              {variant ? (
                <DrawnGraphPrototype
                  state={state}
                  workspace={workspace}
                  variant={variant}
                  place="panel"
                />
              ) : (
                <Pipeline
                  state={state}
                  workspace={workspace}
                  vertical
                  currentIdeaId={idea?.id}
                />
              )}
            </div>
          </ScrollArea>
        </section>
      ) : null}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
