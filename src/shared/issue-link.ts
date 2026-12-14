/** Where an Idea's Issue is on GitHub (ticket 256). */
export interface IssueLink {
  /** How the sheet names it: `#41`, or `owner/repo#41` for another repo. */
  name: string;
  href: string;
}

/** An Issue's address: `https://<host>/<owner>/<repo>/issues/<number>`. */
const ISSUE_ADDRESS = /^(https:\/\/[^/\s]+)\/([^/\s]+\/[^/\s]+)\/issues\/(\d+)$/;

/**
 * The Issue an Idea's Issue field names, on GitHub: `#41` on the Workspace's Issues page,
 * `owner/repo#41` on the same GitHub, or a link to an Issue as it is. Undefined for no Issue,
 * for a number before the board has read where the Issues are, and for anything else, so the
 * sheet never links somewhere wrong.
 */
export function issueLink(reference: string, issuesUrl: string): IssueLink | undefined {
  const typed = reference.trim();
  const link = ISSUE_ADDRESS.exec(typed);
  if (link) return { name: `#${link[3]}`, href: typed };
  const own = /^#(\d+)$/.exec(typed);
  if (own) return issuesUrl ? { name: typed, href: `${issuesUrl}/${own[1]}` } : undefined;
  const other = /^([\w.-]+\/[\w.-]+)#(\d+)$/.exec(typed);
  const site = ISSUE_ADDRESS.exec(`${issuesUrl}/0`)?.[1];
  if (other && site)
    return { name: typed, href: `${site}/${other[1]}/issues/${other[2]}` };
  return undefined;
}

/** A repo's Issues page, from one of its Issues' addresses: `…/issues/41` → `…/issues`. */
export function issuesPage(issueUrl: string): string | undefined {
  const issue = ISSUE_ADDRESS.exec(issueUrl);
  return issue ? `${issue[1]}/${issue[2]}/issues` : undefined;
}
