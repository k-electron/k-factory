# 5. Each Idea has one Issue, opened when it enters the Pipeline

When an Idea moves onto the Pipeline, k-factory opens a GitHub Issue for it in the Workspace's repo; that one Issue is filled into every Stage's Prompt, `/to-spec` writes the spec into it and `/to-tickets` hangs its tickets off it as sub-issues. The owner asked for the matching Issue to be loaded in advance at every Stage, and an Issue opened up front is known for certain.

## Considered Options

- **The owner links the Issue by hand** (first slice). Dropped: the owner asked for it to be automatic.
- **Track the Issue that `/to-spec` opens**, by scanning the repo or the transcript. Dropped as guesswork.
