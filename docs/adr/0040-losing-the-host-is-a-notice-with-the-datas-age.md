# 40. Losing the Host is a notice with the data's age, and a failed first load offers Retry

Spec 169's audit found that a Device losing the Host showed nothing outside the terminal's Reconnecting badge, and that a first load that failed left a Spinner turning for good. Design language §3.2 already said "Alert under the TopBar, with the data's age, not dismissible"; ticket 171 builds it, and this records the calls the build made.

## Decision

- **What counts as unreachable.** A read of the state that fails, or takes longer than 10 s (principle 21's limit), or an event stream that drops or falls silent. The server's stream says `heartbeat`, a named event, whenever it has said nothing for 5 s (`HEARTBEAT_MS`); a page that hears nothing from it, heartbeat included, for three heartbeats' time (`HOST_SILENCE_MS`, 15 s) counts it as dropped, so a network that vanished without closing anything is caught, and one late beat isn't. The Host is back once a read works again; an open stream alone isn't enough. The stream is opened again with the terminal's backoff (half a second, doubling to 5 s), and at once when the page becomes visible or the network comes back. The server announces a change to every new stream, so the state is read as the stream opens. `web/src/hostLink.ts` holds this, with no DOM, so it is unit-tested.
- **A second's grace.** The notice shows once the Host has been unreachable for 1 s, so a blip as a phone wakes doesn't flash it (principle 27).
- **The notice.** "Can't reach the Host", then "Last read 3 min ago. The page updates by itself once the Host answers." What is shown stays (§3.3, partly loaded or offline). It is in the attention colour with `ServerOff`, since nothing the Owner did failed and the Host may come back by itself, as GitHub trouble is. It is announced once, by one `role="status"` region that the app mounts empty from the start and fills as the Host is lost, without the age: a live region added with its words already in it may never be read out, and an age that changes every minute would be read out each time. The band itself is no live region. It has no × and no action: it goes by itself.
- **It outranks every other page notice.** It shows in the TopBar's notice slot on every page, and every other page notice, Waiting's over the Reading view included, fades away while it shows and comes back once the Host answers. One component, `PageNotice`, holds that rule along with the look and motion every page notice shares. While the Host can't be reached, nothing else on the page can be trusted to be current.
- **Look and motion.** A flat band, with no shadow (§1.5, §3.10). It slides in over the content at `open`, so nothing shifts, and only fades as it goes, at `close`, as every page notice now does. Retry is 44 px tall on a coarse pointer and 36 px on a fine one (§1.4).
- **A failed first load.** With nothing to show, the page is the TopBar and the same notice, saying "Nothing has loaded yet", with Retry as the view's one primary action. It loads by itself too, once the Host answers; Retry tries at once. The page fades in once it loads.

## Considered Options

- **The destructive colour and `role="alert"`.** Those are for work that is failing. Losing the Host is a lasting state the Owner can wait out; red would compete with real failures.
- **shadcn's Empty for the failed first load**, as ticket 171 put it. Design language §2.2 keeps Empty for a place with nothing in it yet and rules it out for an outage; the Host notice says the same thing in the same look wherever it shows.
- **Retry in the lasting notice.** It comes back by itself within 5 s of the Host answering, and sooner when the phone wakes; a Retry that usually changes nothing would only add noise. With nothing loaded, Retry is the one thing the Owner can do, so it shows there.
- **Showing the notice at once.** A phone waking drops the stream for a moment; a notice that flashes on and off reads as a jump.

## Consequences

- §1.7 names `ServerOff` for Host unreachable, and §3.2 says it outranks the other notices and that a notice only fades as it goes.
- The heartbeat replaces the old `: keep-alive` comment, which EventSource never surfaces, and still keeps proxies from closing a quiet stream. Every open page hears one small event every 5 s while nothing changes.
- A silent network is told within about 16 s (the silence, then the second's grace); a stream that drops is told within the grace alone.
