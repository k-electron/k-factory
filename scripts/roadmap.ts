// `node scripts/roadmap.ts` (issue 753): after an edit to `docs/roadmap/order.txt`, ranks its
// items by where their lines stand and draws `ROADMAP.md`'s tables from it. The roadmap test
// fails until it has run, so the two never disagree.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { renumbered, roadmapFrom } from "./roadmap-lib.ts";

const root = resolve(import.meta.dirname, "..");
const orderPath = resolve(root, "docs/roadmap/order.txt");
const roadmapPath = resolve(root, "ROADMAP.md");
const order = renumbered(readFileSync(orderPath, "utf8"));
writeFileSync(orderPath, order);
writeFileSync(roadmapPath, roadmapFrom(order, readFileSync(roadmapPath, "utf8")));
console.log(
  "roadmap: ranked docs/roadmap/order.txt and drew ROADMAP.md's tables from it",
);
