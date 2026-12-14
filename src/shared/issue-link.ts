/** Where an Idea's Issue is on GitHub (ticket 256). */
export interface IssueLink {
  /** How the sheet names it: `#41`, or `owner/repo#41` for another repo. */
  name: string;
  href: string;
}

export function issueLink(_reference: string, _issuesUrl: string): IssueLink | undefined {
  return undefined;
}

export function issuesPage(_issueUrl: string): string | undefined {
  return undefined;
}
