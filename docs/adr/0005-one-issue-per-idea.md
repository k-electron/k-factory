# 5. Each Idea has one Issue, opened when it enters the Pipeline

Superseded in part by ADR 0011: the Issue now opens when the Idea is added.

When an Idea moves onto the Pipeline, k-factory opens a GitHub Issue for it in the Workspace's repo; that one Issue is filled into every Stage's Prompt, `/to-spec` writes the spec into it and `/to-tickets` hangs its tickets off it as sub-issues. The owner asked for the matching Issue to be loaded in advance at every Stage, and an Issue opened up front is known for certain.

## Considered Options

- **The owner links the Issue by hand** (first slice). Dropped: the owner asked for it to be automatic.
- **Track the Issue that `/to-spec` opens**, by scanning the repo or the transcript. Dropped as guesswork.

## How (#21)

- The Move from the Idea queue onto a Stage opens the Issue first, then the Session, so the first Stage's Prompt can already name it. k-factory runs `gh issue create` in the Workspace's folder with the Idea's title and notes (since #85, `gh api` POST to the repo's issues, through the one GitHub module, `src/server/github.ts`); `gh` picks the repo from the folder's git remote, so there is nothing to configure per Workspace.
- Only that Move opens one, and only while the Idea has no Issue. A later Move, or an Issue the Owner typed in, opens none.
- When `gh` can't open it (no repo, not signed in, not installed), the Move still goes ahead and the Session still opens. The Idea keeps the reason, shows "No Issue was opened: …" under its Issue field, and the next Move from the queue tries again. Typing an Issue in by hand clears the reason.
- The Spec and Tickets defaults now name the Issue: Spec writes into it and Tickets opens sub-issues of it. An install's Prompts move to these defaults only where the Owner never edited them.
- `k-factory install` checks that `gh` is installed and signed in, and puts it on the agent's PATH.
