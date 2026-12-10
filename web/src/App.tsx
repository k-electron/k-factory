import { Spinner } from "@/components/ui/spinner";
import { useAppState } from "./api";
import { HomePage } from "./components/HomePage";
import { SettingsPage } from "./components/SettingsPage";
import { TerminalPage } from "./components/TerminalPage";
import { WorkspacePage } from "./components/WorkspacePage";
import { navigate, useRoute } from "./route";

export function App() {
  const { state } = useAppState();
  const route = useRoute();

  if (!state) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="size-6" />
      </div>
    );
  }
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
