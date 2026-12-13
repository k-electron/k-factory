# Grill: public docs, kept current with the code (ADR 0049)

12 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below marked **(stand-in)** is the agent's, taken from VISION.md, PRINCIPLES.md, ADR 0030 (UX
from inception, the model for direction 4), ADRs 0002 and 0028, the README, `docs/setup.md`,
`docs/recovery.md`, CONTRIBUTING.md, AGENTS.md, `docs/ux-principles.md`, issues #250 and #276,
PR #277, and the Owner's asks summarized here. The calls that only the Owner can make are listed
apart at the end, each with the default this draft takes. Nothing here is the Owner's answer
until the Owner says so.

## The Owner's asks, summarized

Dec 12, as the repo was about to be made public (the Owner made it public later that day, and PR
#277 merged after it):

- (1) Once the repo goes public, the caution around GitHub CI usage can be dropped, with the caveat that follows.
- The CI strategy should still be smart, but the wording that blocks GitHub CI usage is no longer needed.
- Nor is the wording about relaxing the CI workflow still needed.
- The README should be what a public repo would carry, with clear screenshots and links to the other documentation.
- It should also show CI status, getting-started steps and similar essentials.
- A fuller user guide is probably called for as well.
- Once all these docs are published, they must stay current alongside development.
- Docs are updated as part of each change, never as a separate follow-up task.

Earlier, on the minutes running out (#250): CI would therefore have to run on the local machine instead.
PRINCIPLES.md 6, which still holds: "Build and test locally more; GitHub CI/CD on project-level
branch merges, to avoid wasting CI."

## What is there today

- **README.md** is 16 lines: a tagline, four bullets and a paragraph of links. No picture, no
  badge, no getting-started steps, no word on requirements, security or license.
- **docs/setup.md** installs on the Host in three steps and says what comes after;
  **docs/recovery.md** goes from Carry on to `scripts/k-factory recover`. `scripts/cli.ts` prints
  "See docs/setup.md", so both paths stay.
- **No user guide.** What the Owner does day to day is spread over GLOSSARY.md, the design
  language and the ADRs, all written for whoever builds k-factory.
- **CI:** `main` still has the "Off until the Owner turns it back on: the account's Actions
  minutes ran out" headers and the `workflow_dispatch`-only test from #250. PR #277 (#276) puts
  `push` to `main` back on both workflows and the weekly OSV-Scanner schedule, rewrites the
  "while Actions is off" text in CONTRIBUTING.md, AGENTS.md, PRINCIPLES.md and the
  `scripts/ci-local*.ts` headers, and holds the workflows to those triggers with no
  `pull_request` in a test. It waits for the repo to be public before it merges.
- **Public text:** AGENTS.md already bars real hostnames, tailnet names, logins, emails and
  personal paths. A scan of the tree today finds none: emails are `example.com`,
  `example.invalid` or GitHub and Anthropic noreply addresses, hosts are `example.ts.net` or
  `<your-host>.<tailnet>.ts.net`, folders are `/home/owner/...`. Commit authors are noreply
  addresses. Nothing checks this by machine.
- **License:** `package.json` says `UNLICENSED` and there is no LICENSE file.

## Questions and answers

### Direction 1: the CI caution

**1. What is left of direction 1 once #277 merges?** (stand-in) Only words. #277 already undoes
the relaxed CI workflow (the `workflow_dispatch`-only triggers of #250) and most of the wording that blocks GitHub CI. After it, three kinds of text are left:

- The reason given for "never on a pull request" still points at the outage: the workflow
  headers say `pnpm ci:local` is the gate "(ticket 250)", the ticket where the minutes ran out.
  The reason is principle 6, a strategy, and the text should say so.
- Text that exists only because the repo was private: setup.md's "so the hourly update can pull
  this private repo" for `gh auth setup-git`, and #277's own "Waits for the repo to be public"
  holdback, which is moot once it merges.
- Anything else that counts minutes or treats GitHub CI as a cost: a sweep for "minutes",
  "billed", "Actions is off", "turns it back on" and "private repo" over everything but the
  retros.

**2. Does the Owner's call for a judicious CI strategy mean GitHub CI on pull requests now that it's free?**
(stand-in) No. Principle 6 still holds: build and test locally, GitHub CI on project-level
branch merges. So `pnpm ci:local` posted on a PR's head commit stays the merge gate, GitHub CI
and OSV-Scanner run after each merge to `main` (OSV-Scanner weekly too), and #277's test that
fails any workflow mentioning `pull_request` stays. That test enforces the strategy, not the
caution, and its name and comment say so. Dependabot's PRs keep the same gate.

**3. Are the retros and closed issues rewritten?** (stand-in) No. A retro or issue records what
happened when it happened (#250 is why `ci:local` exists). Only text that tells a reader how
things are now changes.

**4. Does this need an ADR?** (stand-in) No. #277 added none ("the ADRs record product
decisions"), and nothing here is a new decision: it is the wording catching up with #277.

### Direction 2: the README

**5. Who reads the README?** (stand-in) Two readers. A stranger who found the repo, who has a
minute to learn what k-factory is, whether it fits them (a Mac host, Tailscale, Claude Code)
and how it was built; and the Owner, who comes back to it for a link. The first screen is for
the stranger; everything below the fold is links.

**6. What is its outline?** (stand-in) In this order:

1. **Title and one line** saying what it is: a visual orchestrator that drives the Claude Code
   TUI through a Pipeline of Stages, from a phone, reachable only on your tailnet.
2. **Badges:** CI on `main`, OSV-Scanner on `main`, and License once there is one. Each badge
   links to its workflow's runs. Nothing that counts minutes or runs.
3. **Pictures:** three phone screenshots side by side: a Workspace's board (Metro lines with
   Ideas on them), a Session in the Reading view, an Idea's sheet. Light and dark, through
   `<picture>` with `prefers-color-scheme`, so each reader sees their own Appearance.
4. **What it does:** five bullets in the glossary's words: Workspaces and the Idea queue; the
   Pipeline and its Flows on Metro lines; Sessions, the real Claude Code TUI in tmux, opened
   with the Stage's Prompt typed and unsent; the Terminal view and the Reading view; Settings and
   Overrides.
5. **How it works:** one small Mermaid diagram: Device → tailnet (`tailscale serve`, one login)
   → k-factory on the Host → tmux → Claude Code; k-factory ↔ GitHub Issues of each Workspace's
   repo.
6. **Requirements:** a Mac as the Host, Tailscale with HTTPS certificates, tmux, the GitHub CLI
   signed in, Claude Code signed in, Matt Pocock's skills plugin.
7. **Getting started:** the three steps of setup.md cut to their commands (host dependencies,
   skills, clone and install), the address it prints, opening it on a phone, then the first
   Workspace and Skills setup. A link to setup.md for the rest.
8. **Documentation:** the user guide first, then setup, recovery, VISION, PRINCIPLES, GLOSSARY,
   the ADRs, the UX principles and design language, CONTRIBUTING.
9. **How it is built:** Claude builds it through Matt Pocock's skills on GitHub Issues
   (principles 1 and 4); `pnpm ci:local` gates each PR, GitHub CI checks `main` after each
   merge (principle 6).
10. **Security:** listens on 127.0.0.1, published only by `tailscale serve`, admits one tailnet
    login (ADR 0002); never exposed to the internet.
11. **Feedback and contributing,** and **License** (calls A and B below).

**7. How are the screenshots made?** (stand-in) By a Playwright spec on the phone project,
from the same in-process harness as every e2e: a throwaway server with real tmux and the
stand-in `claude`, seeded with placeholder data (Workspaces like "alpha", Ideas with made-up
titles, a fake repo's Issues and Tickets, a canned Transcript). The clock is fixed, motion is
reduced and carets are hidden, so a picture changes only when the UI does. Never from the Host
or a real Workspace: a picture can't leak what it never had. `pnpm docs:screenshots` writes
them.

**8. Where do they live?** (stand-in) `docs/screenshots/`, named by scene and Appearance
(`board-light.png`). They are docs, so they are in the repo, unlike the demo videos that left it
on 11 Dec (those were the Owner's catch-up, not the product's docs) and the Storyboard
frames ADR 0048 keeps outside it (design evidence, many and changing). Docs screenshots are few,
small and each one is shown on a page. A size limit per file keeps the repo light.

**9. How are they kept current?** (stand-in) The spec that writes them also checks them: each
picture is a Playwright visual baseline (`toHaveScreenshot`, with its path set to
`docs/screenshots/`), so `pnpm test:e2e`, and with it `check:all`, the pre-push hook,
`ci:local` and GitHub CI on `main`, fails when the UI no longer looks like its picture. The fix
is `pnpm docs:screenshots` in the same PR and a look at the words around the picture. The app
ships its own fonts and Playwright pins Chromium, so a small tolerance is enough. The Host's
Update runs only `pnpm test`, never e2e, so a picture can't stop an Update.

**10. What about pictures on another platform?** (stand-in) The baselines are made on Linux,
where `ci:local` and GitHub CI run. On any other platform the comparison is skipped, not failed.
If the GitHub runner and the build box disagree by more than the tolerance, that is a bug in
the harness to fix, not a reason to drop the check.

### Direction 3: the user guide

**11. What is the guide for, beside the README?** (stand-in) The README says what k-factory is
and how to install it; the guide says how to use it, for someone who has it running. It is
written for the Owner and for anyone else running their own copy, in the glossary's words.
Everything that tells a builder why (ADRs, design language, research) stays where it is and is
linked, not repeated.

**12. How is it organised?** (stand-in) By what the Owner does, using the seven Jobs of
`docs/ux-principles.md` (Strategy), most frequent first, after a first-day page:

| Page                    | What it covers                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md` (the index) | One line per page, and how the guide's words map to the glossary                                                                      |
| `first-day.md`          | From the address setup.md prints to the first Grill: open it on a phone, add a Workspace, Skills setup, an Idea                       |
| `check.md`              | Does anything need me: Home, the board, Waiting, the meters, the page title                                                           |
| `answer.md`             | Reply to a Waiting Session: the Reading view, the Compose field, the Terminal view, Smart typing                                      |
| `review.md`             | See what an agent did: the Idea's sheet, its Issue, Tickets, Child Ideas, History, past conversations                                 |
| `steer.md`              | Move an Idea: Flows and Metro lines, Routes, the Stage picker, dragging, Done and Finished                                            |
| `capture.md`            | Add an Idea, notes, the Idea queue, picking a Flow                                                                                    |
| `intervene.md`          | Close, Stop, Carry on, Recover, Save to a branch, the Host lost; links docs/recovery.md for the last resort                           |
| `configure.md`          | Settings: Stages, Prompts and Return Prompts, Session policy, Launch options, Routes, Flows' lines, Overrides, Appearance, the Update |

Each page opens with the job in one sentence, then the tasks in it as headed steps, each with
what you see, what to tap and what happens, and one or two phone screenshots, light only.

**13. Why there, and why not fold in setup.md and recovery.md?** (stand-in) `docs/guide/` keeps
the guide in one folder that reads as one book on GitHub. setup.md and recovery.md stay where
they are, because `scripts/cli.ts` and `scripts/k-factory` print their paths, and the guide links
them rather than copying them.

**14. How does it meet ADR 0048's Storyboards (in progress on another branch)?** (stand-in)
Both are cut by Job. A Storyboard is the design of one Intent, for whoever builds it; the guide
page of that Intent's Job says how to do it, for whoever uses it. When a Storyboard changes the
way through an Intent, the same PR changes that Job's guide page (direction 4). Neither waits
for the other.

### Direction 4: kept current in the same PR

**15. What is the rule?** (stand-in) **A change that alters what a reader of the docs would see
or do ships its docs in the same PR.** The README, the user guide, setup.md, recovery.md,
CONTRIBUTING.md and the docs screenshots are as much a part of the change as its tests. A
docs follow-up ticket or PR is not allowed. This is ADR 0049.

**16. Which changes does it cover?** (stand-in) Anything the Owner sees or does in the app (a
control, a page, a word, a default Stage or Prompt); any command in setup.md or recovery.md;
any host dependency, requirement or install step; anything a contributor runs (CONTRIBUTING.md,
`pnpm` scripts). A change with nothing to say (a refactor, a test, an internal fix) says "no
docs" and why, in one line.

**17. How is it enforced, the way ADR 0030 does for UX?** (stand-in) At every step, from
`docs/agents/docs.md`, which `CLAUDE.md` and AGENTS.md point every session at:

1. **Grill:** names the docs the change touches: README section, guide pages, setup or
   recovery, screenshots, CONTRIBUTING.
2. **Spec:** a **Docs** section listing each page and screenshot that changes and the words for
   anything new, in the glossary's terms.
3. **Tickets:** each ticket's acceptance criteria name its docs changes, or say "no docs" and
   why. No ticket exists only to update docs for another ticket.
4. **PR:** the body's Evidence carries a **Docs** line: the pages changed, the screenshots
   regenerated, or "none" and why. `.github/pull_request_template.md` carries the same line for
   anyone opening a PR on GitHub.
5. **Review:** the Standards reviewer gets `docs/agents/docs.md` with CONTRIBUTING.md. A change
   the rule covers without its docs, or docs that now say something untrue, is a hard violation
   and blocks the merge. The Spec reviewer checks the spec's Docs section like any requirement.
6. **Checks:** in `pnpm check` and `check:all`, so on every push, in `ci:local` and in CI (Q18).
7. **Retro:** each retro asks **did the docs drift?** A page found stale is fixed in the next PR,
   and a drift a machine could have caught gets a check.

**18. What can a machine check?** (stand-in) What is mechanical, so review is left with only
whether the words are true:

- **Screenshots match the UI** (Q9): a UI change that alters a pictured screen fails until
  `pnpm docs:screenshots` runs in the same PR.
- **Every picture is used and every link resolves:** each file in `docs/screenshots/` is shown
  by some page, each image a page shows exists, and each relative link and `#anchor` in the
  README, the guide and `docs/*.md` points at a file and heading that exist. Each screenshot
  stays under its size limit.
- **Public text** (Q19), scanned over every tracked text file.

A heuristic such as "web/src changed but docs/ didn't" is not a check: most UI changes need no
new words, and a check that cries wolf gets ignored. That judgement stays with review.

**19. What are the repo rules for public text?** (stand-in) AGENTS.md's list, made checkable
and extended for a public repo, for every file, issue, PR, commit and screenshot:

- No real hostnames or tailnet names: `<your-host>.<tailnet>.ts.net` or `*.example.ts.net`.
- No real logins or emails: `example.com`, `example.invalid`, or the GitHub and Anthropic
  noreply addresses.
- No personal paths: `/Users/<you>`, `~` or `/home/owner`.
- The person is **the Owner**, never a name, and never a gendered pronoun ("they").
- Screenshots come only from the seeded harness, never from the Host.

A unit test scans tracked text files for the first three; the rest is review's.

**20. When does the rule start?** (stand-in) When ADR 0049 merges, for what exists then (the
README, setup.md, recovery.md, CONTRIBUTING.md), and for each guide page from the PR that adds
it. Open specs and tickets get their Docs section or criteria before their next ticket starts,
as ADR 0030 did for UX.

### Order of the work

**21. How does it break into tickets?** (stand-in) Tracer bullets, each with its docs in its own
PR:

- **Now, in parallel:** the docs rule's wiring (`docs/agents/docs.md`, pointers, PR template,
  CONTRIBUTING); the docs checks (links, images, public text); the screenshot pipeline with its
  first picture; the scan of history, issues and PRs.
- **After the screenshot pipeline:** the guide's index, first day, Check and Answer pages.
- **After those, in parallel:** the README; the guide's Review, Steer and Capture pages; the
  guide's Intervene and Configure pages.
- **After #277 merges:** the CI caution sweep (Q1).

The spec is #281. Its tickets: #294 (the docs rule at every step), #295 (docs checks), #296 (the
screenshot pipeline) and #297 (the scan of what went public) start now; #298 (guide: first day,
Check, Answer) after #296; #299 (README) after #296 and #298; #300 (guide: Review, Steer, Capture) and
#301 (guide: Intervene, Configure) after #298; #302 (the CI caution sweep) after #276 closes
with #277.

## The Owner's calls

These are the Owner's to make. Each has the default this draft takes until the Owner answers.

- **A. License.** A public repo with no license is all rights reserved: others may read it but
  not use or fork it in earnest. Which license, if any? _Default:_ none yet. The README's
  License section says so, and `package.json` stays `UNLICENSED`; no ticket waits on this.
  _The Owner's answer (Dec 13):_ license it under MIT. The repo is MIT licensed, with a `LICENSE` file,
  `package.json` saying `MIT` and the README's License badge and section (issue 384).
- **B. What strangers may send.** Once public, anyone can open an issue or a PR. Principle 1 has
  Claude build and the Owner send feedback. _Default:_ issues are welcome and land in
  `needs-triage` for the Owner; pull requests from outside aren't merged, and the README says so
  kindly.
- **C. What going public exposes.** The flip publishes every past issue, PR, commit and review
  comment, including the Owner's words quoted in them, and it can't be taken back. _Default:_ a
  ticket scans history, issues and PRs for hostnames, logins, emails, personal paths and
  anything else private before the flip, changes nothing, and reports what it finds for the
  Owner to decide. **Overtaken:** the Owner made the repo public on Dec 12 before the scan ran,
  so #297 runs after the fact: it still changes nothing and reports what it finds, and the Owner
  decides what to take down or rewrite.

## After the grill

Later on Dec 12 the Owner added a rule of the same kind for clearing up:

- Clearing up branches and worktrees is likewise standard work done alongside each change, not afterwards.

Deleting a merged PR's branch (on GitHub and locally) and removing its worktree happen with the
merge, as one step, not as a later cleanup. ADR 0049 records it beside the docs rule,
CONTRIBUTING.md puts it in the merge steps, and the retro asks whether it happened.
