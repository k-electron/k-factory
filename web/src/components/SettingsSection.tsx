import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/** One titled section of Settings below the Pipeline, announced as a region by its title. */
export function SettingsSection({
  id,
  title,
  description,
  children,
  className,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card
      className="mx-auto mt-6 max-w-2xl gap-2 py-4"
      role="region"
      aria-labelledby={id}
    >
      <CardHeader className="px-4">
        <CardTitle id={id} role="heading" aria-level={2} className="text-sm">
          {title}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className={className ?? "px-4"}>{children}</CardContent>
    </Card>
  );
}
