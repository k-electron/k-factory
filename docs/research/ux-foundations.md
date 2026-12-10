# UX foundations for k-factory

A grounded basis for a UX design philosophy across all of UX, not only status and feedback. k-factory is a phone-first web UI for one Owner who steers autonomous Claude Code agents: Ideas move through the Stages of a Flow, each Stage runs a Session, and the Owner watches, answers and intervenes from a phone or desktop.

**Method.** Only primary sources: the authors' own sites and papers, standards bodies and official platform docs. Every claim carries a reference key such as [nng-heur]; the full URLs are in the reference list at the end. Pages were read with a web fetcher, and some answers came from that fetcher's stored copy of the primary URL, never from a third-party cache, mirror or archive. The sources that could not be fetched are listed in §10.

---

## 1. Garrett: The Elements of User Experience (five planes)

Garrett's original diagram (dated 30 March 2000) runs from **abstract to concrete** and from **conception to completion**. It splits the web into two sides: a **task-oriented** "software interface" and an **information-oriented** "hypertext system" [jjg-pdf]. The book's chapters name the five planes and give the elements on each [jjg-res]:

| Plane         | Elements: functionality side / information side         | What it decides (Garrett's definitions)                                                                                                                                                                                                                                             |
| ------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Strategy**  | User needs; site objectives                             | User needs are "externally derived goals… identified through user research"; site objectives are "business, creative, or other internally derived goals" [jjg-pdf]                                                                                                                  |
| **Scope**     | Functional specifications; content requirements         | Functional specifications are "detailed descriptions of functionality the site must include in order to meet user needs"; content requirements are the "definition of content elements required" [jjg-pdf]                                                                          |
| **Structure** | Interaction design; information architecture            | Interaction design is the "development of application flows to facilitate user tasks"; information architecture is the "structural design of the information space to facilitate intuitive access to content" [jjg-pdf]                                                             |
| **Skeleton**  | Interface design; navigation design; information design | Interface design arranges "interface elements to facilitate user interaction with functionality"; navigation design helps "the user's movement through the information architecture"; information design is "the presentation of information to facilitate understanding" [jjg-pdf] |
| **Surface**   | Visual design                                           | The "graphic treatment of interface elements (the 'look' in 'look-and-feel')" [jjg-pdf]                                                                                                                                                                                             |

Garrett notes that the model leaves out secondary considerations and that it defines neither a process nor team roles [jjg-pdf]. The book's resource list pairs Norman's _Design of Everyday Things_ with the Structure plane [jjg-res]. The rule that each plane is constrained by the plane beneath it comes from the book's text, which could not be fetched (see §10).

## 2. Don Norman: interaction fundamentals

- **Affordances vs signifiers.** "Forget affordances: what people need, and what design must provide, are signifiers." A signifier is "some sort of indicator, some signal in the physical or social world that can be interpreted meaningfully," and "the perceivable part of an affordance is a signifier" [jnd-sig]. Designers care "more about what actions the user perceives to be possible than what is true" [jnd-aff2].
- **Constraints.** Norman names three kinds [jnd-aff2]:
  - Physical: "closely related to real affordances."
  - Logical: they "use reasoning to determine the alternatives."
  - Cultural: "conventions shared by a cultural group."

  "A convention is a constraint in that it prohibits some activities and encourages others" [jnd-aff2]. The revised _DOET_ gives four kinds: physical, cultural, semantic and logical [jnd-doet].
- **Fundamental principles.** In the revised _DOET_ these are affordances, signifiers, mapping, feedback and conceptual models [jnd-doet]. "The presence of feedback can dramatically affect the usability and understandability of a system" [jnd-aff2].
- **Mappings.** A natural mapping is one where "the system's controls represent or correspond to the desired outcome." It helps bridge the gulf of execution [nng-map].
- **Conceptual and mental models.** A mental model is "what the user believes about the system." When it doesn't match the system, either change the design to fit the model or improve labels and explanations so that users form an accurate one [nng-mm]. Gesture-based systems need "a clear conceptual model of the way they interact with the system, their consequences, and means of navigating unintended consequences" [jnd-nui].
- **Gulfs of execution and evaluation.** These come from Hutchins, Hollan and Norman (1986) [nng-gulf]:
  - Execution is "Taking action to accomplish a specific goal."
  - Evaluation is "Understanding the state of the system."

  To bridge evaluation, make the state visible with labels that describe the current state. To bridge execution, label controls with what will happen when they're used. A plan built on a wrong evaluation will fail [nng-gulf]. _DOET_ chapter 2 covers the gulfs and the seven stages of action [jnd-doet].
- **Slips vs mistakes.** "Slips occur when a user is on autopilot, and takes the wrong actions in service of a reasonable goal"; mistakes "occur when a user has developed a mental model of the interface that isn't correct" [nng-mist].
  - Against slips: constraints, sensible defaults, forgiving formatting and suggestions [nng-slip].
  - Against mistakes: research users' mental models, follow conventions, make affordances visible, and offer previews before actions with wide scope [nng-mist].
  - Against both: show the context users need to resume a task, confirm sparingly, support undo, and warn while the error is being made [nng-mist].
- **Designing for error.** "It is time to stop blaming people and instead to design for people." "Mode errors are so common that human factors guidelines recommend against the use of modes." Where modes are needed, make their state clear and obvious [jnd-err].
- **Waiting.** The first of Norman's eight principles for waiting lines is that emotions dominate. Give people a clear conceptual model with feedback while they wait, because "the memory of an event is more important than the experience" [jnd-wait].

## 3. Nielsen Norman Group: heuristics and patterns

**The 10 heuristics** (first published 1994, last reviewed 2024) [nng-heur]:

1. Visibility of system status: "keep users informed about what is going on."
2. Match between the system and the real world: "speak the users' language."
3. User control and freedom: a clearly labeled way to back out of an unwanted action.
4. Consistency and standards: follow platform and industry conventions.
5. Error prevention: "carefully prevent problems from occurring in the first place."
6. Recognition rather than recall: "making elements, actions, and options visible."
7. Flexibility and efficiency of use: accelerators that novices don't see.
8. Aesthetic and minimalist design: no "information that is irrelevant or rarely needed."
9. Help users recognize, diagnose and recover from errors: use plain language and suggest a fix.
10. Help and documentation: searchable, focused on the task, concise.

**Progressive disclosure** "defers advanced or rarely used features to a secondary screen." Show what users need often up front, and make the path to the rest obvious. Designs deeper than two levels "typically have low usability." Staged disclosure, such as a wizard, fails when the steps depend on each other [nng-pd]. Apple HIG also recommends progressive disclosure to make layouts cleaner [hig-layout].

**Information scent and wayfinding.**

- Scent is "the user's imperfect estimate of the value that the source will deliver." Avoid vague labels such as "More" and "Learn more." On small screens the surrounding context may be hidden, so a label has to carry its own meaning [nng-scent].
- Every page should show "where you are now," using cues such as titles, current-section highlighting, breadcrumbs, dates and numbered steps for multistep tasks [nng-here].

**Mobile navigation and reach.**

- Tab bars suit sites with "relatively few navigation options"; beyond about five, targets get too small to fit. The hamburger menu makes options "least discoverable" [nng-mnav].
- Hidden navigation made desktop tasks "at least 39% slower" and mobile tasks 15% slower than combo navigation. With four or fewer top-level links on mobile, show them [nng-hamb].
- Touch targets should be at least **1 cm × 1 cm**, because fingertips are 1.6–2 cm wide. "Targets must first be big enough, and then also spaced well enough." About 2 mm is a common minimum gap [nng-touch].

**Empty states.** Kaplan's three guidelines [nng-empty]:

- Communicate system status: "Totally empty states cause confusion about how and whether the system is working."
- Teach in context.
- "Link directly to the steps that need to be taken" to fill the space.

**Errors and confirmations.**

- Show error messages next to their source, with redundant cues that don't rely on color alone. Match the severity of the treatment to the impact. Use human language with no codes, be precise, give constructive advice and don't blame the user. Keep what the user typed, and catch likely mistakes before they're submitted [nng-err].
- Confirmations: "if you warn people too much, they stop paying attention." Go to great lengths to provide undo, include identifying details in the dialog, and label the buttons with their outcomes, such as "Delete file" and "Keep file" [nng-confirm].

**Response times and progress.**

- 0.1 s "feel that the system is reacting instantaneously"; 1 s "flow of thought to stay uninterrupted"; 10 s "keeping the user's attention focused." Use percent-done indicators beyond about 10 s. If the total isn't known, show absolute progress, such as each item as it's processed [nng-rt].
- Show an indicator for anything over about 1 s, a looped animation for 2–10 s, and percent-done for 10 s or more. Avoid static "Loading…" text. People shown a moving bar were "willing to wait on average 3 times longer" [nng-prog].

**Recognition over recall.** Recognition gives memory more cues. Show options, histories, recent items and suggestions. Gestures depend heavily on recall, so give them visible cues [nng-rr].

**Microcopy.** Microcopy does three jobs: inform, influence and interact. Interaction copy labels what each element does, confirms actions and shows the system's current state [nng-3i]. Command labels should lead with a verb, run about 2–4 words, be specific (prefer a specific verb to "Next"), and stay consistent across places [nng-uicopy].

## 4. Gestalt principles and visual hierarchy

- **Proximity.** "Items close together are likely to be perceived as part of the same group." Proximity can outweigh color or shape. Keep labels near their fields, and recheck groupings when columns stack on small screens [nng-prox].
- **Similarity.** "Items which share a visual characteristic are perceived as more related." Give the same function the same style and a different function a different style. Keep the link color for links only [nng-sim].
- **Common region.** "Items within a boundary are perceived as a group." A boundary "can overpower other grouping principles." Use cards and containers only when whitespace isn't enough, and don't add decorative boxes [nng-cr].
- **Continuation and figure/ground.** "The eye automatically follows lines and curves"; "people divide a scene into foreground and background" [nng-gloss].
- **Visual hierarchy and scale.** Hierarchy is "guiding the eye… in the order of their importance." Scale uses "relative size to signal importance." Contrast is "the juxtaposition of visually dissimilar elements" [nng-vd].
- **Apple.** Put the most important items near the top and leading edge. Use alignment and indentation to convey hierarchy, and group related items with negative space, containers or separators [hig-layout].

## 5. The laws: Fitts, Hick, Tesler

- **Fitts's law (Fitts, 1954).** T = a + b·log₂(2D/w). "The movement time to a target depends on the size of the target and the distance to the target." Place a primary action near the last field. On touchscreens, "it actually takes longer to hit targets placed around the edges," so the edge advantage of mouse UIs does not carry over [nng-fitts].
- **Hick's law (Hick–Hyman).** "The more choices you present to your users, the longer it takes them to reach a decision" [nng-hick]. Hick's 1952 paper was not fetched (§10).
- **Tesler's law (conservation of complexity).** Tesler wrote, c. 1984: "Every application has an inherent amount of irreducible complexity. The only question is: Who will have to deal with it—the user, the application developer, or the platform developer?" [tesler]

## 6. Platform guidance for a phone-first product

**Apple Human Interface Guidelines**

- **Layout.** Respect safe areas. Adapt to size classes rather than device type, and "don't change your app's functionality based on the space it occupies"; only change how much of it is visible, for example a tab bar becoming a sidebar. Be ready for Dynamic Type, where horizontally adjacent views may need to stack [hig-layout].
- **Navigation.**
  - "Use a tab bar to support navigation, not to provide actions"; use a toolbar for actions.
  - Keep the tab bar visible: "If you hide the tab bar, people can forget which area of the app they're in."
  - Don't disable or hide tabs, and explain why a section is empty.
  - "Reserve badges for critical information" [hig-tabs].
- **Gestures.**
  - "Give people more than one way to interact."
  - Respond to gestures "as responsively as possible."
  - "Indicate when a gesture isn't available."
  - A custom gesture must not be "the only way to perform an important action."
  - Shortcut gestures supplement standard controls and don't replace them, for example a swipe back plus a Back button [hig-gest].
- **Feedback.**
  - Match the delivery to how significant the information is: show status passively and interrupt only for possible data loss.
  - Integrate status near the items it describes.
  - "Use alerts to deliver critical — and ideally actionable — information."
  - Warn only about data loss that is unexpected and irreversible.
  - Confirm completion only for significant actions.
  - "Show people when a command can't be carried out and help them understand why" [hig-fb].
- **Accessibility.**
  - Default control size is 44×44 pt, minimum 28×28 pt, with about 12 pt of padding around bezeled elements and 24 pt around unbezeled ones.
  - Contrast follows WCAG AA: 4.5:1 for text up to 17 pt, 3:1 for 18 pt or bold.
  - "Convey information with more than color alone."
  - Support enlarging text by at least 200%. Offer onscreen alternatives to gestures.
  - "Minimize use of time-boxed interface elements" and prefer dismissing views with an explicit action [hig-a11y].
- **Writing.**
  - "Determine your app's voice"; "Match your tone to the context"; "Be clear."
  - "Be action oriented," with verb labels: "Send" beats "Let's do it!"
  - Use consistent terms and step language ("Get Started" … "Done").
  - Avoid "we": "Unable to load content" rather than "We're having trouble…"
  - "Provide clear next steps on any blank screens."
  - Write error messages "as close to the problem as possible," without blame and with the fix.
  - "Choose the right delivery method" for how urgent the message is [hig-write].

**Material Design and Android (official Google docs)**

- The m3.material.io guideline pages are rendered with JavaScript and returned no text (§10). Android's design guidance says: "The navigation bar can hold three to five navigation destinations." Use a navigation rail on large screens, and "avoid using the same bottom navigation bar across sizes" [and-nav].
- Interactive elements need a minimum of **48 dp**, "to correctly follow the Material Design accessibility guidelines." Material components add this padding only when they're interactive [and-48].

**WCAG 2.2 (W3C Recommendation)** [wcag22]

- **1.4.3 Contrast (Minimum), AA.** Text has "a contrast ratio of at least 4.5:1," with exceptions for large text.
- **2.4 Navigable.**
  - 2.4.3 Focus Order (A)
  - 2.4.4 Link Purpose in Context (A)
  - 2.4.6 Headings and Labels (AA)
  - 2.4.7 Focus Visible (AA)
  - 2.4.11 Focus Not Obscured (Minimum) (AA, new in 2.2): a focused component is not entirely hidden by author-created content.
- **2.5.8 Target Size (Minimum), AA.** At least 24×24 CSS px, except where spacing, an equivalent control, inline text, the user agent or an essential presentation applies. W3C recommends aiming for 44×44 (2.5.5) on important controls [wcag-258].
- **3.3 Input Assistance.**
  - 3.3.1 Error Identification (A)
  - 3.3.2 Labels or Instructions (A)
  - 3.3.3 Error Suggestion (AA)
  - 3.3.4 Error Prevention (AA): legal, financial and data-changing submissions must be reversible, checked or confirmed [wcag-334].
  - 3.3.7 Redundant Entry (A): information already given in the same process is auto-populated or available to select [wcag-337].
  - 3.3.8 Accessible Authentication (AA) [wcag22].

## 7. Trust and transparency for automation and AI agents

**Microsoft, Guidelines for Human-AI Interaction** (Amershi et al., CHI 2019) [ms-hax]

| When                   | Guidelines                                                                                                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Initially**          | G1 Make clear what the system can do. G2 Make clear how well it can do it.                                                                                                                                                                  |
| **During interaction** | G3 Time services based on context. G4 Show contextually relevant information. G5 Match relevant social norms. G6 Mitigate social biases.                                                                                                    |
| **When wrong**         | G7 Support efficient invocation. G8 Support efficient dismissal. G9 Support efficient correction. G10 Scope services when in doubt. G11 Make clear why the system did what it did.                                                          |
| **Over time**          | G12 Remember recent interactions. G13 Learn from user behavior. G14 Update and adapt cautiously. G15 Encourage granular feedback. G16 Convey the consequences of user actions. G17 Provide global controls. G18 Notify users about changes. |

**Google PAIR, People + AI Guidebook**

- **Calibrate trust, don't maximize it.** "Users shouldn't implicitly trust your AI system in all circumstances, but rather calibrate their trust correctly."
  - "The best explanation is likely a partial one."
  - "The perfect time to show explanations is in response to a user's action," especially when something fails or is unexpected.
  - "Numeric confidence indicators are risky."
  - "Automate more when trust is high, or risk of error is low," increasing automation in small steps [pair-trust].
- **Scope of autonomy: automate or augment.** Automate tasks that are tedious or beyond people's skill. Augment when people enjoy the task, when "personal responsibility for the outcome is required," when "the stakes of the situation are high," or when preferences are hard to communicate. Even when automating, let users "preview, test, edit, or undo any functions that your AI automates" [pair-needs].
- **Intervene and correct.** "Acknowledge user feedback and adjust immediately—or let users know when adjustments will happen." Provide editability and a manual fallback [pair-fc].
- **Failure.** "Focusing on what your users can do after the system fails empowers them." When the AI fails, return control with a clear handoff: the situation, what to do next and how. Risk rises when users are multitasking, because they have "fewer mental resources available to double-check" [pair-err].
- **Mental models.**
  - "Be up-front about what your product can and can't do."
  - "Explain the benefit, not the technology."
  - "Don't create dead-ends when an AI feature fails."
  - Plan for co-learning between the user and the system [pair-mm].

**Mode awareness and automation surprises (Sarter & Woods, NASA CR-177617, 1993).** Pilots were still surprised by cockpit automation, including uncommanded mode transitions. They struggled with "What is it doing?" and "What will it do next?" The report links this to weak feedback and "opaque interfaces." Its remedy is "better feedback on FMS status and behavior," with displays that make the automation's current state, transitions, goals and options clear [nasa-sw]. Norman reaches the same conclusion: avoid modes, and where they exist make their state obvious [jnd-err].

**Ironies of automation (Bainbridge, Automatica 19(6):775–779, 1983)** [bainbridge-doi]. No primary full text could be fetched. A 2012 retrospective concludes that "the ironies are still there," and that heavier reliance on automation increases the need for skilled, well-practised people who act as "the last line of defence" [baxter2012].

**What these sources agree on.** In each case the agreement holds across at least two sources:

- **Show what the system did and why:** G11 [ms-hax]; explanations in response to user actions [pair-trust]; "What is it doing?" [nasa-sw].
- **Make it easy to intervene, correct and undo:** G7–G9 [ms-hax]; preview, edit and undo [pair-needs]; undo and user control [nng-heur].
- **Scope autonomy to stakes and trust:** G10 [ms-hax]; automate or augment, and automate more as trust grows [pair-needs][pair-trust].
- **Calibrate trust:** G2 [ms-hax]; calibration rather than maximization [pair-trust].

## 8. Continuity, perceived performance and UX writing

- **Continuity across devices and sessions.**
  - Seamlessness means handoffs between channels involve "zero or minimal overhead." "Make it easy to continue activities where they were left off," using sign-in, saved items and deep links [nng-seam].
  - Layouts should stay "familiar" when people rotate, resize or switch devices, with the same functionality at every size [hig-layout].
  - Show the context users need to resume a task [nng-mist], and don't make them re-enter what they already gave [wcag-337].
  - G12: "Remember recent interactions" [ms-hax].
- **Perceived performance.**
  - Skeleton screens are for full-page loads of about 2–10 s and aren't needed under 1 s. Use spinners for a single module and a progress bar beyond 10 s or for uploads. Skeletons "don't replace performance optimization" [nng-skel].
  - RAIL: respond to input within 100 ms; "beyond 1000 milliseconds… users lose focus" [web-rail].
  - Optimistic UI "immediately present[s] the user with the result of performing an Action, even though the Action actually takes time." On failure the UI shows what it showed before, and the error is caught so that a message can be shown [react-opt].
- **Degraded states (GitHub Primer).**
  - "Don't try to conceal or downplay that something is wrong."
  - Keep the parts that work usable, and never hide the global navigation.
  - Don't show a generic empty state for content the user created, because it suggests data loss.
  - Keep outage messages to about five or fewer per page [primer-deg].
- **UX writing.**
  - Primer: "Aim for a seventh-grade or below reading level"; sentence case; "Action labels should start with an imperative verb"; "Do not blame the user"; humor isn't welcome when something fails [primer-content].
  - Apple's writing guidance is in §6 [hig-write], and NN/g's error and microcopy rules are in §3 [nng-err][nng-3i][nng-uicopy].
  - Material's writing pages could not be read (§10).

## 9. Synthesis: the questions a k-factory UX philosophy must answer, plane by plane

Each question names the intent it serves, so that later audits judge a feature by that intent rather than by the component that implements it today.

**Strategy** (user needs and product objectives [jjg-pdf])

1. Which of the Owner's jobs is each surface for (watch, decide, answer, intervene, review), and what does success look like for each? [jjg-pdf][pair-needs]
2. For each Stage, should agents **automate** or **augment**, given the stakes, the Owner's responsibility for the outcome and how hard preferences are to state? [pair-needs]
3. What trust posture do we want: calibrated, never maximized? And how does autonomy grow as trust is earned? [pair-trust][ms-hax G2]
4. Where must people stay skilled and in the loop, so that automation doesn't remove the expertise needed when it fails? [baxter2012][nasa-sw]

**Scope** (functional specs and content requirements [jjg-pdf])
5. What can the Owner always do from a phone: stop, redirect, answer, undo? And what is desktop-only, given that functionality must not change with screen size? [hig-layout][ms-hax G7–G9, G17]
6. What does the product say about what the system did and why, at each Stage and Session? [ms-hax G11][pair-trust]
7. Which actions are irreversible or consequential, and which get undo, which confirmation and which neither? [nng-confirm][hig-fb][wcag-334]
8. What content does each state need: empty, loading, partial or degraded, failed, waiting on the Owner? [nng-empty][primer-deg][pair-err]

**Structure** (interaction design and information architecture [jjg-pdf])
9. What is the Owner's conceptual model of Idea → Flow → Stage → Session, and do the names and hierarchy match it? [nng-mm][jnd-doet]
10. Which modes exist (for example, an agent waiting, running or paused), and is each mode's state unmissable? [jnd-err][nasa-sw]
11. How does the Owner resume across devices and sessions without overhead or re-entering anything? [nng-seam][wcag-337][ms-hax G12]
12. How many levels of disclosure (no more than two), and what is primary versus secondary? [nng-pd]
13. How does a failure hand control back, without dead ends? [pair-err][pair-mm]

**Skeleton** (interface, navigation and information design [jjg-pdf])
14. What are the few top-level destinations in a visible bottom bar (3–5), and how do they adapt on desktop (rail or sidebar)? [hig-tabs][and-nav][nng-hamb]
15. On every screen, can the Owner tell where they are and which Idea, Stage and Session they're looking at? [nng-here][nng-scent]
16. Is status integrated next to the thing it describes, with interruptions reserved for critical, actionable events? [hig-fb][nng-heur #1]
17. Do touch targets meet 44 pt, 48 dp or 1 cm, with spacing, and does every gesture have an onscreen alternative? [hig-a11y][and-48][nng-touch][wcag-258][hig-gest]
18. What does the Owner see within 0.1, 1 and 10 s of acting: an optimistic result, a skeleton or progress? [nng-rt][nng-skel][react-opt]

**Surface** (visual design [jjg-pdf])
19. Do proximity, similarity and common region express the real groupings, and is the hierarchy ordered by importance? [nng-prox][nng-sim][nng-cr][nng-vd]
20. Is state ever carried by color alone, and does all text meet 4.5:1? [hig-a11y][wcag22]
21. Do the voice and tone shift with context (calm for routine updates, direct for failures), with verb-first labels, no blame and plain words? [hig-write][primer-content][nng-err]
22. Are badges and alert styling scarce enough to keep their meaning? [hig-tabs][nng-confirm]

## 10. Sources that could not be fetched

- **Garrett's book text (chapter 2, "Meet the Elements").** The jjg.net chapter PDF and the "simple planes" PDF failed: robots.txt could not be read. The Peachpit excerpt URL redirected to an index page. The rule that each plane depends on the one below is therefore not cited.
- **Bainbridge 1983 full text.** The ScienceDirect page failed (client error). Only the Crossref metadata was read; third-party mirrors were not used.
- **Material Design 3 guideline pages** (navigation bar, accessibility, writing). They render with JavaScript and returned no text. Android developer docs were used instead.
- **Original Fitts (1954) and Hick (1952) papers.** Not looked for on their publishers' sites; the NN/g accounts are used instead.

## References

- [jjg-pdf] Garrett, The Elements of User Experience (diagram, 2000): https://www.jjg.net/elements/pdf/elements.pdf
- [jjg-res] Garrett, Elements, additional resources by chapter/plane: http://www.jjg.net/elements/resources/
- [jnd-sig] Norman, Signifiers, not affordances: https://jnd.org/signifiers-not-affordances/
- [jnd-aff2] Norman, Affordance, Conventions and Design (Part 2): https://jnd.org/affordance-conventions-and-design-part-2/
- [jnd-doet] Norman, The Design of Everyday Things, revised edition: https://jnd.org/the-design-of-everyday-things-revised-and-expanded/
- [jnd-err] Norman, Human Error? No, Bad Design: https://jnd.org/human-error-no-bad-design/
- [jnd-nui] Norman, Natural User Interfaces Are Not Natural: https://jnd.org/natural-user-interfaces-are-not-natural/
- [jnd-wait] Norman, The Psychology of Waiting Lines: https://jnd.org/the-psychology-of-waiting-lines/
- [nng-heur] https://www.nngroup.com/articles/ten-usability-heuristics/
- [nng-gulf] https://www.nngroup.com/articles/two-ux-gulfs-evaluation-execution/
- [nng-mist] https://www.nngroup.com/articles/user-mistakes/
- [nng-slip] https://www.nngroup.com/articles/slips/
- [nng-map] https://www.nngroup.com/articles/natural-mappings/
- [nng-mm] https://www.nngroup.com/articles/mental-models/
- [nng-pd] https://www.nngroup.com/articles/progressive-disclosure/
- [nng-scent] https://www.nngroup.com/articles/information-scent/
- [nng-here] https://www.nngroup.com/articles/navigation-you-are-here/
- [nng-mnav] https://www.nngroup.com/articles/mobile-navigation-patterns/
- [nng-hamb] https://www.nngroup.com/articles/hamburger-menus/
- [nng-touch] https://www.nngroup.com/articles/touch-target-size/
- [nng-empty] https://www.nngroup.com/articles/empty-state-interface-design/
- [nng-err] https://www.nngroup.com/articles/error-message-guidelines/
- [nng-confirm] https://www.nngroup.com/articles/confirmation-dialog/
- [nng-rt] https://www.nngroup.com/articles/response-times-3-important-limits/
- [nng-prog] https://www.nngroup.com/articles/progress-indicators/
- [nng-rr] https://www.nngroup.com/articles/recognition-and-recall/
- [nng-3i] https://www.nngroup.com/articles/3-is-of-microcopy/
- [nng-uicopy] https://www.nngroup.com/articles/ui-copy/
- [nng-prox] https://www.nngroup.com/articles/gestalt-proximity/
- [nng-sim] https://www.nngroup.com/articles/gestalt-similarity/
- [nng-cr] https://www.nngroup.com/articles/common-region/
- [nng-gloss] https://www.nngroup.com/articles/visual-design-cheat-sheet/
- [nng-vd] https://www.nngroup.com/articles/principles-visual-design/
- [nng-fitts] https://www.nngroup.com/articles/fitts-law/
- [nng-hick] https://www.nngroup.com/videos/hicks-law-long-menus/
- [nng-skel] https://www.nngroup.com/articles/skeleton-screens/
- [nng-seam] https://www.nngroup.com/articles/seamless-cross-channel/
- [tesler] Larry Tesler, The Law of Conservation of Complexity: https://nomodes.com/computing-history
- [hig-layout] https://developer.apple.com/design/human-interface-guidelines/layout
- [hig-tabs] https://developer.apple.com/design/human-interface-guidelines/tab-bars
- [hig-gest] https://developer.apple.com/design/human-interface-guidelines/gestures
- [hig-fb] https://developer.apple.com/design/human-interface-guidelines/feedback
- [hig-a11y] https://developer.apple.com/design/human-interface-guidelines/accessibility
- [hig-write] https://developer.apple.com/design/human-interface-guidelines/writing
- [and-nav] https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns
- [and-48] https://developer.android.com/develop/ui/compose/accessibility/api-defaults
- [wcag22] https://www.w3.org/TR/WCAG22/
- [wcag-258] https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- [wcag-334] https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html
- [wcag-337] https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html
- [ms-hax] Amershi et al., Guidelines for Human-AI Interaction, CHI 2019: https://www.microsoft.com/en-us/research/wp-content/uploads/2019/01/Guidelines-for-Human-AI-Interaction-camera-ready.pdf
- [pair-trust] https://pair.withgoogle.com/chapter/explainability-trust/
- [pair-needs] https://pair.withgoogle.com/chapter/user-needs/
- [pair-fc] https://pair.withgoogle.com/chapter/feedback-controls/
- [pair-err] https://pair.withgoogle.com/chapter/errors-failing/
- [pair-mm] https://pair.withgoogle.com/chapter/mental-models/
- [nasa-sw] Sarter & Woods, NASA CR-177617 (1993): https://ntrs.nasa.gov/api/citations/19940008774/downloads/19940008774.pdf
- [bainbridge-doi] Crossref record, Bainbridge 1983: https://api.crossref.org/works/10.1016%2F0005-1098%2883%2990046-8
- [baxter2012] The ironies of automation… still going strong at 30? (ECCE 2012): https://research-portal.st-andrews.ac.uk/en/publications/the-ironies-of-automation-still-going-strong-at-30/
- [web-rail] https://web.dev/articles/rail
- [react-opt] https://react.dev/reference/react/useOptimistic
- [primer-content] https://primer.style/foundations/content
- [primer-deg] https://primer.style/product/ui-patterns/degraded-experiences/
