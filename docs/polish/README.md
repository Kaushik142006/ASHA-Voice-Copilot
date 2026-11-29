# Presentation polish

Baseline: `62cbdbe` (latest main fetched before editing). Before shipping, fast-forwarded the subsequent pitch-only commits through `576e332`; app source baseline is unchanged.

## Scope

Only stylesheet rules, additional presentation classes, icons, visible copy and layout markup were changed. All existing event handlers, `disabled` conditions, accessible button labels and test IDs were compared against the baseline using a TypeScript AST walk and were unchanged. No API, speech transport, extraction, risk, persistence, authentication, sync or rate-limit implementation was edited. No tests were changed. One visible-only `tapAndSpeak` key was added in all five dictionaries.

## Screen changes

- Login: voice brand, purpose sentence, clear field/supervisor introductions, large identity cards, initials, native-script language badges, neutral profile placeholders, busy-card styling and keyboard focus rings. Existing requests and navigation remain intact.
- Home: stronger new-visit hierarchy and a visible green microphone/ring motif on phones; clearer stat labels.
- Patient identity: stronger selected border and readable household details.
- Capture: 104 px mobile / 112 px desktop microphone, coloured halo, explicit idle/listening/processing/speaking/error presentation, localized action label. The same button sticks within the mobile visit flow as the manual form scrolls. A layout-only wrapper is used; there is no duplicate mic or scroll listener.
- Capture form: 16 px labels, stacked mobile readings, larger numbers, aligned units, readable symptom controls, stronger “No other symptoms” action and a distinct “Heard” panel.
- Review: voice control uses the same colour states, larger values, stronger changed-field highlight and a reserved 68 px correction-status region. Existing live regions remain intact.
- Results/history: consistent no-flag/refer/urgent badge colours and larger call controls.
- Top bar: larger language selection and connection text; navigation can wrap rather than truncate.
- ANM: horizontally scrollable navigation on phones, switch/sign-out actions preserved, readable tables contained inside their scroll regions, large drawer actions and stronger risk badges. Existing closed-case conditions already suppress the action buttons and were retained.
- Reduced motion: scoped animation/transition overrides. No libraries or fonts added. The existing app uses a light theme; no new dark-mode implementation was introduced.

## Mic states

| Existing state | Presentation |
| --- | --- |
| Idle | Green mic, pale ring, localized “Tap and speak” |
| Listening | Red mic/stop control, pulsing halo, existing listening text |
| Processing | Slate-blue button, existing spinner and processing text |
| Speaking | Purple button; capture shows a speaker icon and speaking text |
| Error | Muted slate control; existing error alert remains visible |

Sampled foreground/background contrast ratios: idle 8.61:1, listening 6.38:1, processing 8.54:1, speaking 7.72:1, body muted text 5.87:1, urgent warning 7.38:1, refer badge 6.14:1. These are token checks, not an exhaustive rendered accessibility audit.

## Screenshot and device validation status

Requested screenshots: before/after at 360 x 640 and desktop for login, home, capture idle, capture listening, review, result and ANM dashboard. Also check layout at 414 px and native-language wrapping.

**No screenshots were obtained in this environment.** The browser controller repeatedly timed out/reset while opening both the local preview and the deployed app; its inventory request also timed out. The local preview itself returned HTTP 200, but a profile-route compilation took approximately 10 minutes under host load. No placeholders or reconstructed images are presented as screenshots. Rendered checks at 360/414/desktop widths and microphone-state screenshots remain outstanding.

## Decisions and limits

- Kept all existing handlers, accessible mic labels and test selectors. Only added classes.
- Used existing voice/error state for styling; did not alter transitions or microphone availability.
- Used a neutral profile placeholder because distinguishing initial loading from a successfully empty response would require new loading state. Existing error state still supplies failure wording.
- Kept a single mic button with CSS sticky positioning, avoiding a second mic or new event logic.
- Kept the global error/live-region placement and all urgent controls. Arbitrarily long localized errors can still grow vertically; a fixed-height truncating alert was deliberately avoided.
- Did not implement new dark-mode behaviour or translate the English-only supervisor application, which would require adding locale plumbing beyond a presentation pass. Existing field i18n is retained.
- Did not change case action conditions; latest main already has closed-case guards.

## Verification

See `VERIFICATION.md` for actual command outcomes. Browser checks and Docker must be treated separately from unit/type/build checks.
