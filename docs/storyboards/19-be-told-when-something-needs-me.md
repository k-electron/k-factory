# 19. Be told when something needs me, outside the app

**Status:** not built (a future Storyboard, drawn as designed only). Nothing reaches the Owner
outside k-factory today: ux-principles 18 leaves Web Push over Tailscale an open question. The
as-built column says so; the grill and spec that build it start from the as-designed column
(#353).

## The Intent

| Field             | Answer                                                                                                                                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Job               | Check                                                                                                                                                                                                           |
| Trigger           | A Session starts to need the Owner (Waiting, a Bell, Exited or Stopped) while no Device is showing that Session                                                                                                 |
| Outcome           | The Owner knows within moments, from the lock screen, which Idea needs them and why, and one tap takes them to the place they answer it                                                                         |
| Frequency         | Many times a day once on                                                                                                                                                                                        |
| Context           | The phone locked or in another app; the Owner away from k-factory, often doing something else; at a desk, another tab in front                                                                                  |
| Cost of a mistake | Missing one costs an idle agent for hours, as today. Too many costs the Owner's attention, and a muted k-factory is worse than none: only what needs the Owner is sent (principle 18). Turning it off undoes it |
| Lands on          | The phone's lock screen or notification list, where the notification is                                                                                                                                         |

## The steps

### Step 1: turn it on, once per Device

| Part                | As built  | As designed                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Not built | Settings, `/settings`, a **Notifications** section beside Appearance, since both are this Device's own; and once, an offer on Home                                                                                                                                                                                                                                                                                                                                                |
| First screen        | Not built | On Home, the first time on a Device and only while nothing needs the Owner, so it never takes Home's default from a Needs-you row: an offer under the TopBar, at the lowest urgency (§3.2), "Get told when a Session needs you, on this Device." with **Turn on** and **Not now**. In Settings: the section's Heading, one Switch, "Tell me when a Session needs me", and its line: "On this Device: a Session Waiting, ringing the Bell, Exited or Stopped, as Home lists them." |
| Primary action      | Not built | **Turn on** in the offer, its one default Button; in Settings, the Switch (guide: on or off, applies at once → Switch, §2.3). Either asks the browser's permission from the Owner's own tap                                                                                                                                                                                                                                                                                       |
| Actions beside it   | Not built | Not now: an outline Button that dismisses the offer on this Device (§3.9). The Switch stays in Settings either way (§3.2: the same action stays in the place's settings)                                                                                                                                                                                                                                                                                                          |
| Way back            | Not built | The Switch turns it off; the offer, once dismissed, doesn't come back on this Device                                                                                                                                                                                                                                                                                                                                                                                              |
| Decoration          | Not built | None: Settings stays the densest page (§3.12), and an offer is a page notice, which takes none                                                                                                                                                                                                                                                                                                                                                                                    |
| Elevation and shade | Not built | None: the offer is a flat band (§1.5, "Page notices stay flat"); the Switch sits on the page                                                                                                                                                                                                                                                                                                                                                                                      |

### Step 2: a notification arrives

| Part                | As built  | As designed                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Not built | The phone's lock screen and notification list; a desktop's notification area. Its link is the Session's address, `/s/:id`                                                                                                                                                                                                                                                                                                       |
| First screen        | Not built | One notification per Session: its title the Idea's name and what it needs ("Share sheet is Waiting for you"; "Export to CSV has exited"), its body the Stage, the Workspace and the question's first line ("Grill stage · alpha: Where should Share sheet live?"). A newer one for the same Session replaces it; it is taken back once the Session no longer needs the Owner; nothing is sent while a Device shows that Session |
| Primary action      | Not built | Tap the notification                                                                                                                                                                                                                                                                                                                                                                                                            |
| Actions beside it   | Not built | None of k-factory's: the system's own dismiss                                                                                                                                                                                                                                                                                                                                                                                   |
| Way back            | Not built | The system's                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Decoration          | Not built | None: the system draws it                                                                                                                                                                                                                                                                                                                                                                                                       |
| Elevation and shade | Not built | None                                                                                                                                                                                                                                                                                                                                                                                                                            |

### Step 3: tap it, and land at the question

| Part                | As built  | As designed                                                                                                                                                                                                                                           |
| ------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place and address   | Not built | The Session page, `/s/:id`, at the question (Storyboard 3, step 2); an open k-factory tab or window is brought forward rather than a second opened                                                                                                    |
| First screen        | Not built | Storyboard 3, step 2 as designed: the Idea's chip face as the TopBar's title, the question at the conversation's end under the "Waiting for you" notice. For an Exited or Stopped Session, its notice with Carry on and Close Session (Storyboard 11) |
| Primary action      | Not built | Answer in terminal (Storyboard 3)                                                                                                                                                                                                                     |
| Actions beside it   | Not built | As Storyboard 3                                                                                                                                                                                                                                       |
| Way back            | Not built | Up, to the Idea's sheet; Back leaves the app as it came                                                                                                                                                                                               |
| Decoration          | Not built | As Storyboard 3                                                                                                                                                                                                                                       |
| Elevation and shade | Not built | As Storyboard 3                                                                                                                                                                                                                                       |

## The moves

| From step | To step | The Owner's action                     | §1.6 rule                                                                                   | Shared element (the thread)                                     | As built, if it differs |
| --------- | ------- | -------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------- |
| 1         | 2       | Turn on, then the Allow of the browser | The offer fades out at `close` (§3.2); the Switch's thumb moves at `hover`                  | None: a setting                                                 | Not built               |
| 2         | 3       | Tap the notification                   | The first load: the TopBar at once, cross-fading into the page (rule 5's last line, rule 9) | The Idea's name: the notification's title is the TopBar's title | Not built               |

**One thread:** the Idea's name and what it needs are the notification's title, then the Session's
TopBar, with its Waiting icon, then the question it named. **The outcome lands:** the Owner is at
the question, and answering it is Storyboard 3's last two steps.

## The budget

| Counted from     | As built                                               | As designed                                                                                                      |
| ---------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| The notification | Not built: the Owner has to open k-factory to find out | 1 tap to the question; 3 to the answer sent (Answer in terminal, then ↵ on the recommended option, Storyboard 3) |
| Turning it on    | Not built                                              | Once per Device: Turn on (1) and the browser's Allow (1), from Home's offer                                      |

## The branches

| State       | What the Owner sees, and the way on                                                                                                                                                                                                                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty       | Nothing needs the Owner: nothing arrives. The Switch's line says what would                                                                                                                                                                                                                                                 |
| Loading     | The app opened from a notification shows its TopBar at once and the page fades in (§1.6 rule 9)                                                                                                                                                                                                                             |
| Failed      | The Owner declined the browser's permission: the Switch is off and its line says notifications are blocked for k-factory in this browser's settings. On an iPhone where k-factory isn't on the Home Screen, the Switch is off and its line says to add it there first, and how (the grill settles whether that holds, #353) |
| Offline     | The Host can't reach the push service, or the Device the Host: nothing arrives, and Home, once opened, shows what needs the Owner as Storyboard 1 does. A notification for a Session answered meanwhile is taken back once the Host can reach the service                                                                   |
| Waiting     | Several Sessions need the Owner: one notification each, the newest on top; each opens its own Session. The page title's count says how many are left                                                                                                                                                                        |
| Wide screen | A desktop browser shows the same notification; a click brings the open k-factory tab forward at the Session, else opens one                                                                                                                                                                                                 |

## Gaps

| Step    | As built                                               | As designed                                                                 | Ticket |
| ------- | ------------------------------------------------------ | --------------------------------------------------------------------------- | ------ |
| 1, 2, 3 | Not built: nothing reaches the Owner outside k-factory | The offer and Switch, one notification per Session, the tap to the question | #353   |

## The walk

None until it is built: a future Storyboard has no walk. When #353 builds it, its walk
(`e2e/storyboard-19-be-told-when-something-needs-me.spec.ts`) turns the Switch on, makes a Session
Waiting, and opens the Session from the notification's address at its budget of 1 tap.
