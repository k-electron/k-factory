# 55. An Idea's pull request is the one that closes its Issue, read from the Issue's timeline

Ticket 456, under #179; grill `docs/grills/2026-12-13-idea-sheet-leads.md`, question 1;
Storyboard 5, steps 2 and 4. The Idea sheet's On GitHub rows show the branch and the PR of the
Idea's work, so the Host has to know which pull request that is.

## Decision

- **The PR is the one whose description closes the Idea's Issue** with one of GitHub's closing
  keywords (close, fix or resolve in any form, as "Closes #43"), which is what GitHub itself uses
  to close the Issue on merge. A PR that only mentions
  the Issue is not it.
- **Read from the Issue's timeline, on each sync** (ADR 0013): GitHub's REST timeline lists a
  cross-reference from every PR that mentions the Issue, with the PR's description and state;
  the Host keeps those that close it, then reads the chosen PR for its head branch. Both reads
  send the ETag of their last answer, so an unchanged Issue costs no rate limit, as the
  sub-issues' reads don't (ADR 0015). It runs for the same Ideas as the sub-issues' read: the
  open ones, and one that finished in this sync.
- **One PR per Idea:** an open one before a merged one before one closed unmerged, the latest of
  each. A PR from another repo is passed over, since its `#43` is another repo's.
- **Kept on the Idea** (`ideas.pull_request`, migration 25) as its number, link, state (open,
  merged or closed), head branch and the branch's link, so the sheet draws it from state already
  loaded and keeps it while GitHub can't be read.

## Considered Options

- **GitHub's GraphQL `closedByPullRequestsReferences`.** Exact, including a PR linked by hand in
  GitHub's sidebar, but every other read is REST through `gh api` and the stand-in GitHub the
  tests run against speaks REST; a hand link with no keyword is rare for an agent's PR.
- **List the repo's pull requests and search their descriptions.** One read per Workspace, but
  only the newest page is cheap; an older Idea's PR would fall off it.
- **A search query per Idea.** Search has its own, much smaller rate limit.

## Consequences

- A PR linked only in GitHub's sidebar, with no closing keyword in its description, shows no
  rows; nor does one that only mentions the Issue. The Stage prompts don't ask for a closing
  keyword today; a PR opened the usual way, as k-factory's own are, writes `Closes #n`.
- A Done Idea keeps the PR it had when it finished, as it keeps its Tickets.
