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

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g;
const TAILNET = /[\w<>*-]+(?:\.[\w<>*-]+)*\.ts\.net\b/g;
/** An account name ends before a sentence's punctuation or a string's escape (`\n`). */
const PERSONAL_PATH =
  /\/(?:Users|home)\/(<[^>/\s]+>|[^/\s"'`)<>\]\\]*[^/\s"'`)<>\]\\.,;:!?])/g;

/** Each rule: what it finds, whether a match is allowed, and how to fix one that isn't. */
const RULES: {
  name: string;
  pattern: RegExp;
  allowed: (match: RegExpMatchArray, placeholders: Placeholders) => boolean;
  fix: string;
}[] = [
  {
    name: "private email",
    pattern: EMAIL,
    allowed: ([email], { emailDomains, emails }) => {
      const address = (email ?? "").toLowerCase();
      return (
        emails.includes(address) || emailDomains.includes(address.split("@")[1] ?? "")
      );
    },
    fix: "use an address at example.com, example.org or example.invalid",
  },
  {
    name: "private tailnet name",
    pattern: TAILNET,
    allowed: ([name], { tailnetNames, tailnetSuffix }) =>
      tailnetNames.includes(name ?? "") ||
      `.${name ?? ""}`.toLowerCase().endsWith(tailnetSuffix),
    fix: "write <your-host>.<tailnet>.ts.net, or a name under example.ts.net",
  },
  {
    name: "personal path",
    pattern: PERSONAL_PATH,
    allowed: ([, name], { homeNames }) => homeNames.includes(name ?? ""),
    fix: "use a placeholder account such as /Users/owner or /home/owner",
  },
];

/** Each private-looking email, tailnet name or personal path in `text`, the file `file`. */
export function privateText(
  file: string,
  text: string,
  placeholders: Placeholders,
): TextProblem[] {
  const retro = file.startsWith("docs/retros/");
  return text.split("\n").flatMap((line, index) =>
    RULES.flatMap(({ name, pattern, allowed, fix }) =>
      [...line.matchAll(pattern)]
        .filter((match) => !allowed(match, placeholders))
        .map((match) => {
          const how = retro
            ? `redact it to a placeholder (the only edit a retro gets): ${fix}`
            : `${fix} (a new placeholder goes in ALLOWED in test/public-text.test.ts)`;
          return `${file}:${index + 1} ${name}: ${match[0]} — ${how}`;
        }),
    ),
  );
}
