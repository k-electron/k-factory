// What `node scripts/roadmap.ts` writes (issue 753): `docs/roadmap/order.txt` is the one order a
// person edits, and `ROADMAP.md`'s tables are drawn from it, so a roadmap change is one edit.
// Pure, so it is tested without the files.

/** One item of the order: a line `#<issue>  <rank>  <type>  <phase>  <title>`. */
interface Item {
  issue: string;
  rank: number;
  type: string;
  phase: string;
  title: string;
}

const ITEM = /^(#\d+)\s+\d+\s+(\S+)\s+(\S+)\s+(.*)$/;

/** The order's items, ranked by where they stand, first line first. */
export function orderItems(order: string): Item[] {
  const items: Item[] = [];
  for (const line of order.split("\n")) {
    const match = ITEM.exec(line);
    if (match)
      items.push({
        issue: match[1] ?? "",
        rank: items.length + 1,
        type: match[2] ?? "",
        phase: match[3] ?? "",
        title: (match[4] ?? "").trim(),
      });
  }
  return items;
}

/** The order with each item's rank set by where its line stands, everything else as it was. */
export function renumbered(order: string): string {
  let rank = 0;
  return order
    .split("\n")
    .map((line) => {
      const match = ITEM.exec(line);
      if (!match) return line;
      rank += 1;
      const [, issue, type, phase, title] = match;
      return `${issue}  ${String(rank).padStart(3, "0")}  ${type}  ${phase}  ${title}`;
    })
    .join("\n");
}

const HEADER = ["Rank", "Issue", "Type", "Phase", "Title"];

/** A Markdown table of `items`, padded as a formatter would leave it. */
function table(items: Item[]): string[] {
  const rows = [
    HEADER,
    ...items.map((item) => [
      String(item.rank),
      item.issue,
      item.type,
      item.phase,
      item.title,
    ]),
  ];
  const widths = HEADER.map((_, column) =>
    Math.max(...rows.map((row) => (row[column] ?? "").length)),
  );
  const line = (row: string[]) =>
    `| ${row.map((cell, column) => (column === 0 ? cell.padStart(widths[column] ?? 0) : cell.padEnd(widths[column] ?? 0))).join(" | ")} |`;
  const rule = `| ${widths.map((width, column) => (column === 0 ? `${"-".repeat(width - 1)}:` : "-".repeat(width))).join(" | ")} |`;
  return [line(rows[0] ?? HEADER), rule, ...rows.slice(1).map(line)];
}

/**
 * `roadmap` with each phase's table drawn again from `order`. A table belongs to the phase its
 * `## ` heading opens with (Now, Next, Later or Parked); the headings and the words around the
 * tables are the roadmap's own, written by hand.
 */
export function roadmapFrom(order: string, roadmap: string): string {
  const items = orderItems(order);
  const lines = roadmap.split("\n");
  const out: string[] = [];
  let phase: string | undefined;
  for (let at = 0; at < lines.length; ) {
    const line = lines[at] ?? "";
    const heading = /^## (\w+)/.exec(line);
    if (heading) phase = heading[1]?.toLowerCase();
    if (line.startsWith("| Rank") && phase) {
      while ((lines[at] ?? "").startsWith("|")) at += 1;
      const inPhase = phase;
      out.push(...table(items.filter((item) => item.phase === inPhase)));
      continue;
    }
    out.push(line);
    at += 1;
  }
  return out.join("\n");
}
