# When something goes wrong

k-factory keeps your work in three places, and each survives on its own: your Workspace folders
(git), Claude Code's own saved conversations, and tmux, where every Session runs. This page goes
from the gentlest fix to the last resort.

## A Session is Stopped or Exited

Its page says why and offers **Carry on**: a new Session at the same Stage, with the same model,
effort and advisor, in the conversation it was in. `Carry on where you stopped. Check the
working tree first.` is typed in for you to send or edit.

With **Carry on after a Session stops** on in Settings, as it starts, k-factory does this by
itself for a Session it saw running that stopped without you: Claude Code crashed, or tmux or
the Host went away. When Claude Code was working, the Prompt is sent; otherwise it is typed. A
Session that keeps stopping soon after it starts gets three tries, then waits for you
([ADR 0068](adr/0068-a-session-that-stops-by-itself-carries-on.md)).

## Carry on can't help

Open the Idea, then **Recover** at the foot of its sheet. When the Workspace folder has
uncommitted work, it comes first: **Save to a branch** commits all of it, new files included, to
a new `rescue/<issue>-<time>` branch. Your working tree, staged changes and current branch stay
exactly as they were. Under it, every conversation the Idea has had, newest first: open one and
**Carry on** goes on in it in a new Session at the Idea's Stage, or **Open Session** goes to the
Session still running in it.

## k-factory's page doesn't load

On the Host, in the k-factory clone (`~/Library/Application Support/k-factory/app` on a Mac,
`~/.local/share/k-factory/app` on Linux):

```sh
scripts/k-factory recover
```

It reads k-factory's database directly, so it works with the server stopped, and printing
changes nothing. For each Idea that has had a Session, it prints:

- each conversation, newest first, as a command to paste in a terminal:
  `cd '<folder>' && claude --resume <conversation> --model <model> …`, with the Session's
  Launch options (model, effort and advisor). Nothing is typed in for you, and k-factory doesn't see the Session.
- the command that saves the folder's unsaved work to a rescue branch, as Recover does. It
  names the clone in full, so it runs from any folder:

```sh
scripts/k-factory recover save <idea id>
```

## Sessions still running in tmux

The Sessions live on k-factory's own tmux socket, so they outlive the server. To see them and
type into one directly:

```sh
tmux -L k-factory ls
tmux -L k-factory attach -t kf-<session id>
```

Detach with `Ctrl-b d`; the Session keeps running. Leave it running unless you mean to close it.

## After a restart

tmux doesn't survive a restart of the Host, so every Session stops. Once k-factory is back, each
one that was running carries on by itself in its conversation. With **Carry on after a Session
stops** off, each shows as Stopped, with **Carry on**
([ADR 0068](adr/0068-a-session-that-stops-by-itself-carries-on.md)).

## An Idea has no Issue

An Idea added while GitHub couldn't be reached shows "No Issue was opened". You don't need to do
anything: once GitHub answers, the next sync (every minute while the board is open) opens its
Issue. If GitHub had opened one but the answer never came back, or the Host went down in between,
the sync finds that Issue by a hidden marker in its body and links it, so no second Issue opens.
