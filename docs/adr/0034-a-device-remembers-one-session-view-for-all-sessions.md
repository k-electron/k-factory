# 34. A Device remembers one Session view for all its Sessions

Spec #140 gives every Session two views, the Reading view and the Terminal view (#141). Which one opens decides whether the Owner lands on a page to read or on Claude Code's TUI, and design language §3.9 said a Device remembers the view "per place", which for a Session page would mean one choice per Session. #146 built something else: one choice for all of a Device's Sessions. This records that choice, and the loading pattern the Reading view brought to §3.8.

## Decision

- **One choice per Device.** The view the Owner last tapped, Reading or Terminal, is what every Session opens in on that Device, kept in its browser storage. It never reaches the Host, so a phone and a laptop each keep their own.
- **Before any choice, the screen decides.** A phone opens the Reading view, where reading and the Compose field suit a small screen and a thumb. A wider screen opens the Terminal view, where Claude Code's own TUI has room.
- **A typed Prompt opens the terminal.** A Session that has just opened with its Prompt typed in and unsent (a Move, an open or a Carry on, ADR 0006) opens in the Terminal view, where the Prompt is, so sending it is one Enter. This doesn't change the remembered choice, and it lasts for that page's history entry only, so it holds through a reload of that page and nothing else.
- **Older turns load into a fixed slot.** The Reading view opens on the latest turns and loads older ones a page at a time as the Owner scrolls within a screen of the top, into a slot of fixed height: a Spinner after 1 s, or what failed and Try again. The turn being read stays where it is as a page lands above it, kept by the app, since an iPhone's WebKit has no scroll anchoring (#142, design language §3.8).

## Considered Options

- **One choice per Session.** What §3.9's "per place" implied. The Owner switches views to suit the Device and the moment, not the Session, so a per-Session choice would mean switching again in every Session opened, and the stored choices would pile up as Sessions come and go.
- **Always open the Reading view.** A wide screen has room for the terminal, and the Owner at a desk mostly works in it.
- **Keep the choice on the Host.** A phone and a laptop want different views; one shared choice would flip the other Device's view.
- **Leave older-turn loading to the browser's scroll anchoring.** WebKit on iPhone doesn't anchor, so the page would jump as older turns land, against design language §1.6 rule 3.

## Consequences

- Switching views in one Session changes what every other Session opens in on that Device, which is the point, and it is one tap back.
- The typed-Prompt rule rides on the history entry, so a link to a Session (which carries no such entry) always opens the remembered view.
- §3.9 lists the view as the one per-Device choice among the per-place ones, so it no longer contradicts itself.
- The choice is stored as design language §3.9's rules for browser storage say: under a `k-factory.` key, with a version, and a choice stored before versions still reads.
