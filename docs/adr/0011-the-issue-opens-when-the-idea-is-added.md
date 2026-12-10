# 11. An Idea's Issue opens when the Idea is added

This changes ADR 0005's "opened when it enters the Pipeline". The owner asked for every piece of the app's state to be kept in sync with the GitHub issues used by Matt Pocock's process (#81), so GitHub is the record of every Idea, the Idea queue included (#82). An Idea that lived only on the Host until it was moved would be missing from GitHub, so its Issue opens as soon as it is added.

## Considered Options

- **Keep opening it on the first Move** (ADR 0005). Dropped: the Idea queue would exist only on the Host, and an Issue labelled `idea` on GitHub couldn't be told apart from one k-factory hasn't opened yet.
- **Make adding wait for the Issue.** Dropped: gh can take seconds, or a minute when the network hangs, and the Owner adding an Idea from a phone should see it at once.

## Decision (#86)

- Adding an Idea answers at once; its Issue opens behind the answer, in the Workspace's repo, with the Idea's title and notes, labelled `idea`. The Issue number, or the reason there is none, then reaches every Device as a change.
- k-factory makes the `idea` label the first time it opens an Issue in a repo, and keeps a label the Owner already made as it is.
- A Move onto the Pipeline opens no second Issue. One made while the Issue is still opening waits for it, so the first Stage's Prompt can name it.
- When gh can't open it, the Idea is still added and shows "No Issue was opened: …". The next Move from the Idea queue onto the Pipeline tries again, as before; the sync loop (#89) will retry without one.
- An Issue the Owner typed in while gh was still working is kept. Stopping the server waits for an Issue still opening, as it waits for a Move.
