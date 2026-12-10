# 13. The board reads GitHub back, and GitHub wins what it changed

ADR 0011 and 0012 write each Idea to its Issue. For GitHub to be the record (#81), a change made there, by the Owner on another computer or by an agent working the Idea, has to reach the board too (#88).

## Considered Options

- **GitHub always wins.** Each read sets the Idea to what its Issue says. Dropped: a Move made on the phone is written to GitHub behind the answer (ADR 0012), so a read that lands first would put the Idea back where it was.
- **The board always wins.** Dropped: then nothing done on GitHub would show, which is the point of the sync.
- **Webhooks.** Dropped: the server is reachable only through Tailscale (principle 2), so GitHub can't call it.

## Decision (#88)

- The board keeps, for each Idea, the Issue's title, body, `stage:` label and state as it last read or wrote them. A read compares the Issue with that: a field GitHub changed since wins; a field GitHub still has as before keeps the board's value. A successful write moves the record on, so the board's own change doesn't come back as GitHub's.
- An open Issue labelled `idea` that no Idea has becomes a new Idea, in the Idea queue or at the Stage its label names. A closed one no Idea has is left alone.
- Closing an Issue makes its Idea Done; closed as not planned, the Move says so. Reopening brings a Done Idea back to the place its label names.
- A `stage:` label that names no Stage leaves the Idea in the Idea queue, flagged with the label, until a known label or none replaces it. An Issue with more than one `stage:` label is left where it is.
- A Move that comes from GitHub opens no Session: Sessions are opened from the board.
- The board reads a Workspace's Issues when its page opens, every minute while it is in sight, when it comes back from the background, and after each of its own writes. Reads of one Workspace never overlap, and each waits for that Workspace's writes. GitHub answers an unchanged list with 304, which costs no rate limit.
- The Workspace shows when it last read GitHub and why the last read failed. With no GitHub repo it says its state stays on the Host, and the Ideas there are k-factory's alone.
