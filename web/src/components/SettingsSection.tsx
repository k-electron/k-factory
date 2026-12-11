import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One titled section of Settings, announced as a region by its heading. Sections are set apart
 * by their heading and the space between them, not boxed in Cards (principle 25, design
 * language 1.3 and 2.4).
 */
export function SettingsSection({
  id,
  title,
  description,
  children,
  className,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className="mx-auto mt-5 grid max-w-2xl gap-3 first:mt-0"
      aria-labelledby={id}
    >
      <div className="grid gap-1">
        <h2 id={id} className="font-medium text-base">
          {title}
        </h2>
        {description && <p className="text-muted-foreground text-sm">{description}</p>}
      </div>
      <div className={cn("text-sm", className)}>{children}</div>
    </section>
  );
}
