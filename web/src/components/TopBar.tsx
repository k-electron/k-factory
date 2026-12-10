import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/**
 * The bar at the top of every page: a back button where there is somewhere to go back to. A
 * page `notice` floats just under it, over the content, so its arrival shifts nothing (design
 * language 3.2).
 */
export function TopBar({
  title,
  subtitle,
  onBack,
  actions,
  notice,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  actions?: ReactNode;
  notice?: ReactNode;
}) {
  return (
    <header className="relative flex h-14 shrink-0 items-center gap-2 border-b px-2 pt-[env(safe-area-inset-top)]">
      {onBack ? (
        <Button variant="ghost" size="icon" aria-label="Back" onClick={onBack}>
          <ArrowLeft />
        </Button>
      ) : (
        <div className="w-2" />
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-semibold leading-tight">{title}</h1>
        {subtitle ? (
          <p className="truncate text-muted-foreground text-xs leading-tight">
            {subtitle}
          </p>
        ) : null}
      </div>
      <div className="flex items-center gap-1">{actions}</div>
      {notice}
    </header>
  );
}
