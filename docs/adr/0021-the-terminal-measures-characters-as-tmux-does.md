# 21. The terminal measures characters as tmux does

tmux owns the terminals (ADR 0001) and decides how many columns each character takes. xterm.js draws what tmux sends, so wherever the two disagree on a character's width, the cursor and everything after it land in the wrong place, and Claude Code's redraws garble (#50).

## Decision

- xterm.js loads `@xterm/addon-unicode-graphemes`, which measures emoji, skin tones, flags and joined emoji the way tmux 3.x lays them out. k-bench does the same for the same reason (its ADR 0009).
- The addon is pinned to an exact version, unlike the other `@xterm` packages, because its authors mark it experimental: Dependabot proposes each new version as its own PR, and the emoji test checks it.
- The terminal measures its cells in its own font: JetBrains Mono at first, Monaspace Neon since #125. Until the font has loaded it shows the fallback and doesn't connect, so tmux never starts at a size measured in the wrong font. If the font fails to load, it connects anyway, at the fallback's size.

## Considered Options

- **Waiting for the font before opening the terminal at all.** Not needed: xterm.js measures again when its font changes, and the Session isn't connected until then. The e2e check holds the font back and compares tmux's pane width with the font's cells.

## Consequences

- An upgrade of xterm.js or of the addon means running `e2e/emoji-phone.spec.ts`, which compares where text after an emoji is drawn with where tmux puts it.
