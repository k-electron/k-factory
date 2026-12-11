import { SPECIMEN_PARTS, type SpecimenSection } from "./designLanguage.ts";
import { GLIDE_SCREENS } from "./follow.ts";

/**
 * The Design page's Sections index (ticket 266): its sections by part, narrowed as the Owner
 * types, read from the page's own list of sections, so a section added there shows here with
 * nothing else to keep; and how the page gets to the one picked.
 */

/** One part of the design language, with the sections of it the index shows. */
export interface PartSections {
  number: string;
  name: string;
  sections: SpecimenSection[];
}

/** `sections` under their parts, in order; a part with none of them isn't listed. */
export function sectionsByPart(sections: readonly SpecimenSection[]): PartSections[] {
  return SPECIMEN_PARTS.map((part) => ({
    ...part,
    sections: sections.filter((section) => section.number.split(".")[0] === part.number),
  })).filter((part) => part.sections.length > 0);
}

/**
 * The sections that match what the Owner typed: by the start of their number ("3.1" finds 3.1,
 * 3.10 and 3.11), or by any part of their name, whatever the case. Nothing typed matches all.
 */
export function sectionsMatching(
  sections: readonly SpecimenSection[],
  filter: string,
): SpecimenSection[] {
  const wanted = filter.trim().toLocaleLowerCase();
  return sections.filter(
    (section) =>
      section.number.startsWith(wanted) ||
      section.name.toLocaleLowerCase().includes(wanted) ||
      `${section.number} ${section.name}`.toLocaleLowerCase().startsWith(wanted),
  );
}

/**
 * How the page gets to a section `distance` px away: a glide within two screens of it, a
 * cross-fade past that, so it never whips through the page, and a cross-fade under reduced
 * motion (design language 1.6, rules 4 and 8), as Go to latest does.
 */
export function goToBy(
  distance: number,
  viewport: number,
  reduce: boolean,
): "glide" | "cross-fade" {
  return !reduce && Math.abs(distance) <= viewport * GLIDE_SCREENS
    ? "glide"
    : "cross-fade";
}
