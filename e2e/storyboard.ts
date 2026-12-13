import type { Page } from "@playwright/test";
import type { Harness } from "../test/harness.ts";

export interface Target {
  role: Parameters<Page["getByRole"]>[0];
  name: string;
  level?: number;
  within?: string;
}

export interface StoryboardStep {
  name: string;
  shows: Target;
  primary: Target | null;
  next?: Target;
  belowFirstScreen?: number;
}

export interface Storyboard {
  intent: number;
  slug: string;
  lands: string;
  budget: number;
  steps: StoryboardStep[];
  setup?: (h: Harness) => Promise<void>;
}

export interface WalkOptions {
  base: string;
  pictures?: { dir: string; scheme: "light" | "dark" };
  timeout?: number;
}

export async function walk(
  _page: Page,
  _storyboard: Storyboard,
  _options: WalkOptions,
): Promise<{ taps: number }> {
  throw new Error("not walked yet");
}

export function walkStoryboard(_storyboard: Storyboard): void {}
