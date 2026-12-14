import { createContext, type ReactNode, useContext } from "react";
import { cn } from "@/lib/utils";
import { stagger } from "../decoration";

/**
 * True while Settings is on its first draw (`useFirstDraw`), so its sections rise in then and
 * never on a save or a refresh from the Host (ticket 246).
 */
export const SettingsFirstDraw = createContext(false);

/**
 * One titled section of Settings, announced as a region by its heading. Sections are set apart
 * by their heading, in the Heading style, and the space between them, not boxed in Cards
 * (principle 25, design language 1.2, 1.3 and 2.4). On Settings' first draw each rises in at
 * its `step` on the page, 40 ms apart (design language 3.12); nothing else in it is decorated.
 */
export function SettingsSection({
  id,
  step,
  title,
  description,
  children,
  className,
  glide,
}: {
  id: string;
  /** The section's place on the page, from 0 at the top: when it rises in. */
  step: number;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Its name for a glide around it, where it moves as a list above it changes (ticket 192). */
  glide?: string;
}) {
  const rising = useContext(SettingsFirstDraw);
  return (
    <section
      data-slot="settings-section"
      data-glide={glide}
      className={cn(
        "mx-auto mt-5 grid w-full max-w-2xl gap-3 first:mt-0",
        rising && "decor-rise",
      )}
      style={stagger(step)}
      aria-labelledby={id}
    >
      <div className="grid gap-1">
        <h2 id={id} className="font-medium text-base tracking-title">
          {title}
        </h2>
        {description && <p className="text-muted-foreground text-sm">{description}</p>}
      </div>
      <div className={cn("text-sm", className)}>{children}</div>
    </section>
  );
}
