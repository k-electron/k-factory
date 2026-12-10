# Retro: #150, a conversation that can't be found is never replaced silently (PR #160)

**Went well**

- The Spec review caught a false notice before merge: a resume that ran and then exited with an error also reached the launcher's fallback. Its own Red proved it, and needing both the fallback mark and the hook's `startup` source fixed it.
- Renaming "lost" to "not found" kept the glossary's Session words straight before they reached the page.

**Went badly**

- A batch edit script stopped partway through one file and left it half renamed. Each file had to be checked by hand.
- The first Red still missed the resume-then-error path, though the #149 retro had asked for failure paths first.

**Change**

- Make edits one file at a time, and check `git diff` after each step before moving on.
- Before writing a recovery Red, list every way the launcher can reach a branch: here, a resume that fails at once, and one that runs and then fails.

This retro is in #151's PR, the first one after the merge it covers.
