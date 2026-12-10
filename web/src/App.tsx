import { useRef } from "react";
import { Spinner } from "@/components/ui/spinner";
import { type AppState, useAppState } from "./api";
import { HomePage } from "./components/HomePage";
import { HostContext } from "./components/HostNotice";
import { SettingsPage } from "./components/SettingsPage";
import { TerminalPage } from "./components/TerminalPage";
import { TopBar } from "./components/TopBar";
import { WorkspacePage } from "./components/WorkspacePage";
import { navigate, useRoute } from "./route";

/** A page fading in at `open` (design language 1.6, rule 9). */
const FADE_IN =
  "h-full animate-in fade-in-0 duration-(--motion-open-duration) ease-(--motion-open-easing)";

export function App() {
  const { state, host } = useAppState();
  // Once the first load has failed, what replaces it fades in rather than cutting (ticket 171).
  const failedFirst = useRef(false);
  if (!state && host.lost) failedFirst.current = true;
  return (
    <HostContext value={host}>
      {state ? (
        failedFirst.current ? (
          <div className={FADE_IN}>
            <Page state={state} />
          </div>
        ) : (
          <Page state={state} />
        )
      ) : host.lost ? (
        // The first load failed: the Host notice says so and offers Retry (design language 3.3).
        <div className={`flex flex-col ${FADE_IN}`}>
          <TopBar title="k-factory" />
        </div>
      ) : (
        <div className="flex h-full items-center justify-center">
          <Spinner className="size-6" />
        </div>
      )}
    </HostContext>
  );
}

function Page({ state }: { state: AppState }) {
  const route = useRoute();
  switch (route.page) {
    case "settings":
      return <SettingsPage state={state} />;
    case "terminal":
      // Keyed, so another Session's page (as after Carry on) starts with none of this one's state.
      return (
        <TerminalPage key={route.sessionId} state={state} sessionId={route.sessionId} />
      );
    case "workspace": {
      const workspace = state.workspaces.find((w) => w.id === route.workspaceId);
      if (!workspace) {
        navigate({ page: "home" });
        return null;
      }
      return <WorkspacePage state={state} workspace={workspace} />;
    }
    default:
      return <HomePage state={state} />;
  }
}
