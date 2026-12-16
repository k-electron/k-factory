# Grill: a tap on a web address in a Session's terminal opens it (#680)

16 Dec 2026. A short grill with `/grill-with-docs` by an agent standing in for the Owner: no answer
needs the Owner's judgement. Every answer is the agent's, taken from #680, k-bench's issues #297,
#300 and #301 (the same fix, landed after the Owner hit it on an iPhone), `src/server/tmux.ts`,
`web/src/terminalConnection.ts` and `web/src/touchScroll.ts` on `main`. The calls the agent made
are marked **(call)**.

## Questions and answers

1. **How do Claude Code's links reach the terminal?** tmux drops OSC 8 hyperlinks unless the
   outer terminal has the `hyperlinks` feature, and Claude Code sends none inside tmux unless
   `FORCE_HYPERLINK=1`. The server adds `hyperlinks` to the `xterm*` terminal features it already
   sets for `sync`, and starts each Session with `FORCE_HYPERLINK=1`, as k-bench does.
2. **And an address printed as plain text?** A link provider finds `http` and `https` addresses
   within one line of the terminal, less trailing punctuation. **(call)** An address that wraps
   onto the next line isn't found: a wrapped line in tmux's output is two rows to xterm.js, and
   Claude Code's own links come as hyperlinks anyway.
3. **What does a tap do?** A clean tap on a link opens it in a new tab, `noopener`, with no
   confirm box. The tap reaches neither the terminal nor tmux, so the keyboard stays down and no
   mouse report is sent. A drag, a tap that stops a glide, or a tap off a link behaves as today.
4. **How is the link under a finger found?** xterm.js only finds links under a hovering pointer.
   The tap asks each of the terminal's link providers for the line under it, its hyperlinks'
   provider first, as k-bench does. **(call)** That reads xterm.js's internal list of providers;
   if a later xterm.js renames it, a tap opens nothing and the console says why, and the phone
   test fails.
5. **The desktop?** **(call)** Out of scope (#680 is the phone). With hyperlinks now passed
   through, xterm.js's default would ask `confirm()` on a plain click; a Cmd-click (Ctrl-click off
   a Mac) opens the link instead, and a plain click stays tmux's.
6. **Which addresses?** Only `http:` and `https:`. Anything else stays plain text.
7. **Docs?** One sentence in the guide's Terminal view section: a tap on a web address opens it.

## The Owner's side

The work serves Intent 2, Watch a Session: a branch on its Terminal view step, recorded in
Storyboard 2's branches. It adds no control: the link is already on screen.

- **Job:** open what Claude Code points at, usually a pull request or a dev server it started.
- **Frequency:** several times a day, at the end of most Build Stages.
- **Context:** a phone, one hand, mid-Session, often with the keyboard down.
- **Cost of a mistake:** low. A tap meant as a scroll opens a tab, which the Owner closes; a link
  opens nothing in the Session, so nothing undoes. The Host's loopback goes through the Preview,
  as the Reading view's links do, since the phone's own has nothing on it.
- **The set:** one action, open, on one link. It does not grow.
