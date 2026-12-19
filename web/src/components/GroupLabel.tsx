import type { ReactNode } from "react";

/**
 * A group's label inside a sheet or card (design language 1.2, ticket 850): the Label tier in
 * muted capitals, its count muted on the right. The words stay sentence case; only the style
 * draws them in capitals. Inside a fold's button it is spans; with `heading` it is the group's
 * `h2`, the count kept out of the heading's name. A page's section keeps the Heading tier.
 */
export function GroupLabel({
  count,
  heading = false,
  children,
}: {
  count?: ReactNode;
  heading?: boolean;
  children: ReactNode;
}) {
  const Box = heading ? "div" : "span";
  const Name = heading ? "h2" : "span";
  return (
    <Box className="flex min-w-0 flex-1 items-baseline gap-2 text-label text-muted-foreground">
      <Name className="min-w-0 truncate uppercase">{children}</Name>
      {count === undefined ? null : <span className="ml-auto font-normal">{count}</span>}
    </Box>
  );
}
