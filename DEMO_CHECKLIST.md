# Working prototype demo — target 2 minutes 45 seconds

Use fictional information. Record only behavior that actually works in the browser you show. Keep the YouTube video public or unlisted and under three minutes.

## Before recording

- Start with `docker compose up --build`, or `pnpm build && pnpm start` for a production preview.
- Open `/asha` and `/anm/dashboard` in separate tabs.
- Select a matching installed voice and test microphone permission yourself. Browser speech support varies; prepared transcripts are an explicit keyless fallback, not live recognition.
- Visit `/asha` online before testing an offline reload, so its service worker can cache the shell and scripts.
- Run `pnpm typecheck`, `pnpm test`, `pnpm lint`, and `pnpm build`.
- Check the ANM phone in Settings. Do not tap 108 or call a real person while filming.

## 0:00–0:20 — Problem

An ASHA's hands are occupied during a home visit. Paper records and delayed form entry can delay a supervisor's view of concerning readings. Show the responsive home screen and language choices.

## 0:20–1:15 — Speak, check and correct

Choose the Marathi Sunita example. Confirm her identity using household details. Either speak the displayed visit yourself on a supported browser or clearly say that you are using the prepared transcript.

Use 7 months, BP 135/88 and Hb 8.2. Show the extracted numbers. Open the upper-BP correction and enter or say `BP 125 बाय 88`. Show that Hb remains 8.2. Read the summary back. Explicitly confirm, by voice on a supported browser or using the checkbox and save button.

Show the Refer result and its reason. Explain: the deterministic demo rules flag readings; the app does not diagnose. “Saved on device” and “received by demo server” are distinct states.

## 1:15–1:45 — Supervisor receives the visit

Switch to the ANM dashboard. Wait for polling, find the newly confirmed visit and open its alert. Confirm BP is 125/88 and Hb is 8.2. Acknowledge the alert. Explain that the demo logs the alert, sends no SMS, and needs a durable authenticated backend before field use.

## 1:45–2:15 — Urgent and offline behavior

On the Kannada Geetha case, enter Hb 6.2 manually while offline. Show the immediate local warning and call controls before completing other missing readings. Confirm and save; it must remain queued. Reconnect and retry from Visit history. It should reach the demo server once, without duplicates.

## 2:15–2:35 — Negation and recovery

Use the Tamil example: BP 150/96 with `ரத்தப்போக்கு இல்லை`. Bleeding must remain absent, rather than causing a bleeding alert. Reload a saved visit or recover an unfinished draft to show persistence.

## 2:35–2:45 — Honest close

Summarise: voice-supported capture, human confirmation, local warnings and supervisor prioritisation. The next work is Android and dialect trials, clinician review, authentication and durable delivery—not a claim of proven health outcomes.
