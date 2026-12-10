# Retro: #148, Carry on resumes the latest conversation (PR #155)

**Went well**

- The fake Claude Code reports its conversation through the same hook as the real one, so `/clear` and a resume were tested end to end, through tmux, not against a stub.
- Keeping every conversation a Session reports, not only the latest, gave Recover (#152) what it needs at no extra cost.

**Went badly**

- The first Return Prompt test passed without the fix, because the Return Prompt also starts with `/grill-with-docs`. Review caught it; a mutation check confirmed the stronger assertion.
- A new migration landed without its undo, and twelve store tests failed before the gap was found.

**Change**

- An assertion that a Prompt is right also checks for a phrase only the wrong Prompt has.

This retro is in #149's PR, the first one after the merge it covers.
