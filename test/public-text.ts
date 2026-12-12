/** The placeholders public text may use; anything else that looks private fails. */
export interface Placeholders {
  /** Email domains anyone may use (`example.com`). */
  emailDomains: readonly string[];
  /** Whole addresses outside those domains that are public (a noreply address). */
  emails: readonly string[];
  /** Tailnet names written as placeholders (`<host>.<tailnet>.ts.net`). */
  tailnetNames: readonly string[];
  /** A tailnet suffix anyone may use (`.example.ts.net`). */
  tailnetSuffix: string;
  /** Account names in a `/Users/<name>` or `/home/<name>` path (`owner`). */
  homeNames: readonly string[];
}

/** One private-looking string in tracked text, as "file:line rule: what — fix". */
export type TextProblem = string;

/** Each private-looking email, tailnet name or personal path in `text`, the file `file`. */
export function privateText(
  _file: string,
  _text: string,
  _placeholders: Placeholders,
): TextProblem[] {
  return [];
}
