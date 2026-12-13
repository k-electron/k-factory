# Retro: #226, an edit left while the Host is lost is held on the Device (PR #278)

**Went well**

- One hook, `useSavedText`, took over every field that saves on its own (an Idea's title, notes and Issue, a Workspace's name, a Stage's texts, a Flow's lines, a Route's name), so holding, saving and the Host wait are one rule rather than seven copies.
- The held edits live in a DOM-free module (`heldEdits.ts`) with the Device store's version and size bound, so keeping an edit across a reload, saving each once and dropping one whose Idea is gone were vitest cases before any e2e ran.
- The open question (whose edit wins after the Host comes back) was decided in the PR and recorded as an ADR, with the reason GitHub wins (#89) doesn't apply between two of the Owner's own Devices.

**Went badly**

- The ADR took number 0043 while open PRs took 0044 to 0049 and merged first; it went in as ADR 0050, renumbered at the merge.
- The motion check counted a button's border colour as movement, because the browser reports `border-color` as four sides; it failed the Sheet motion test only on a busy machine, and the same one-commit fix had to ride in both this PR and #279.
- A test that reopened the sheet while the Host was lost tapped a chip under the Host notice, which is ticket 227's problem; it closes the page instead until that lands.
- Its last GitHub run before the merge failed on the section-glide flake (#307), fixed on main by #308; bringing the branch up to date took that fix in, and the merge with #274 (pages move like pages) met in `App.tsx`, where the held edits' save now sits beside the first load's fading TopBar. The next run caught a keyboard test reading the terminal's box before its refit (issue 326); the test now waits for the refit, with its bound kept.

**UX drift:** none. No new control: text edits stay inline (2.1), the Overrides stay Selects and wait as a Stage's Launch options do, and "Waits for the Host" is words at the label's row (3.3, 3.5, 3.9).

**Clear-up:** GitHub deletes the head branch on merge; the worktree and local branch go in the same step (ADR 0049).

**Change**

- An ADR's number is taken at the merge, not at the grill: the build drafts it as `docs/adr/XXXX-…` and the merge picks the next number free on main and on open PRs.
