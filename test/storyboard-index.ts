/** What `storyboardMisfits` holds to one another (ticket 284). */
export interface StoryboardSet {
  index: string;
  files: string[];
  walks: string[];
  walksToCome: Record<number, number>;
}

export function storyboardMisfits(_set: StoryboardSet): string[] {
  return [];
}
