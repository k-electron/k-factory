import { CloudAlert, CloudCheck, HardDrive } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Workspace } from "../api";
import { githubStatus } from "../githubStatus";

const ICONS = { read: CloudCheck, trouble: CloudAlert, local: HardDrive };

/** The Workspace's line about GitHub: when it last read the Issues, or why it couldn't (#88). */
export function GithubStatusLine({ workspace }: { workspace: Workspace }) {
  const status = githubStatus(workspace, Date.now());
  const Icon = ICONS[status.kind];
  return (
    <p
      role="status"
      aria-label="GitHub"
      className={cn(
        "flex shrink-0 items-center gap-1.5 border-b px-4 py-1 text-muted-foreground text-xs",
        status.kind === "trouble" && "text-status-attention",
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="min-w-0 truncate">{status.text}</span>
    </p>
  );
}
