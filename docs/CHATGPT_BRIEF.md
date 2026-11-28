# Brief for the AI coding assistant: finishing the ASHA Voice Copilot prototype

Read this whole file before changing code. The deadline is tomorrow, so prefer small, safe, finished changes over big rewrites. Work on branch `feat/sarvam-api`.

## 1. What the product is

A voice-first app for India's ASHA health workers. The ASHA speaks a pregnancy home visit in Hindi, Marathi, Kannada, Tamil or English. The app turns speech into readings (BP, Hb, month of pregnancy, danger symptoms), reads them back for confirmation, flags risk with a **deterministic rule engine**, and alerts the supervising ANM on a dashboard. Pitch line: **"Flags only. Never diagnoses."**

Stack: Next.js 15 (App Router, React 19), TypeScript, Tailwind, Dexie (IndexedDB), Vitest, pnpm. Sarvam AI for speech-to-text, text-to-speech and extraction. Setup: [CONFIGURATION.md](CONFIGURATION.md).

## 2. Rules you must not break

1. **AI never sets risk.** Risk (`Normal` / `Refer` / `Urgent`) comes only from `src/lib/risk/engine.ts` and `thresholds.ts`. Don't change thresholds.
2. **Nothing is saved or alerted until the ASHA confirms the read-back.** Confirmation accepts only exact yes words (`confirmationReply` in `src/lib/field/voice.ts`).
3. **Never resolve a disagreement silently.** If the local extractor and Sarvam disagree, mark the field unclear and ask again (`reconcileServerFields`). Never turn a symptom into "absent" unless the speaker clearly negated it.
4. **No invented numbers.** No fake confidence scores, no hard-coded results, no "matched record" when nothing matched. Every number on screen comes from stored data or the speaker.
5. **Secrets stay on the server.** `SARVAM_API_KEY` is read only in `src/app/api/*`. Never use a `NEXT_PUBLIC_` variable for it, never commit `.env`.
6. **Fictional data only.** Keep the "Flags only. Does not diagnose." line on result and case screens.
7. **Keep tests green.** Run `pnpm typecheck && pnpm test && pnpm lint` before every commit; add a test for every behaviour you change.

## 3. Where things live

| Area | Files |
|---|---|
| ASHA visit screen (the main demo) | `src/components/field/FieldWorkspace.tsx`, route `/asha` |
| Voice: recording, extraction, negation, guided answers | `src/lib/field/voice.ts`, `src/lib/field/numbers.ts` (spoken numbers) |
| Risk rules | `src/lib/risk/` |
| Server routes | `src/app/api/stt`, `tts`, `extract`, `query`, `visits/confirm`, `anm/data` |
| ANM question answering | `src/lib/query/index.ts`, page `/anm/enquiry` |
| ANM dashboard | `src/app/(anm)/anm/dashboard/page.tsx` |
| Demo data store (in memory) | `src/lib/db/mockStore.ts` |
| Offline queue | `src/lib/field/storage.ts`, `src/lib/offline/dexieDb.ts` |
| Translations | `src/messages/{en,hi,mr,kn,ta}.json` (add every new key to all 5) |

## 4. Tasks, in priority order

Do them in order. Each has a "done when". Commit after each one.

### P0 — must work in the demo

**1. Instant alerts on the ANM dashboard (replace polling).**
`src/lib/realtime/hub.ts` is imported in browser components, so server events never reach the browser; the dashboard only updates through a 4-second poll.
- Put the hub on `globalThis` (like `mockStore`), add `src/app/api/events/route.ts` (Server-Sent Events, `runtime = "nodejs"`, `dynamic = "force-dynamic"`, a 15 s `: ping`, unsubscribe on abort).
- Add a `useServerEvents` client hook (`EventSource('/api/events')`). Use it in the dashboard, alerts page, `AppShell` and the ASHA result screen instead of `realtimeHub.subscribe`. Keep a slow (30 s) poll as backup. De-duplicate alerts by id.
- Play a short sound and show the toast for a new **Urgent** alert.
- *Done when:* confirming an urgent visit on `/asha` shows the alert on `/anm/dashboard` in another tab in under 1 second.

**2. Speech fallback when Sarvam is unavailable.**
`listen()` in `voice.ts` always records and posts to `/api/stt`. If that fails (no key → `503`, network error, timeout) the ASHA only sees an error.
- On failure, fall back to browser speech recognition (the existing Web Speech code path in `listen()`), then to typed entry. Add an 8–10 s timeout on the `/api/stt` fetch.
- Show the last heard transcript under the question, so the worker sees what the app understood.
- *Done when:* with `SARVAM_API_KEY` removed, the mic still works in Chrome via browser speech; with the key, Sarvam is used.

**3. Data survives a server restart.**
The server store is in memory. Add `src/lib/db/persist.ts` (server only, `import "server-only"`) that loads `.data/store.json` at start and writes it (atomic temp file + rename, debounced 100 ms) inside `mockStore.notifyListeners()`.
- First change the 5 client files that `import { EnrichedAlert, … } from "@/lib/db/mockStore"` to `import type`, or the browser build will pull in `fs`.
- Add `.data/` to `.gitignore` and a volume `./.data:/app/.data` in `docker-compose.yml`.
- *Done when:* confirm a visit, restart `pnpm dev`, and the visit and alert are still on the dashboard.

**4. Remove fake confidence.** `SarvamSttAdapter` returns `confidence: 0.93`. Return `null` (update the type) unless Sarvam's response has a real value. *Done when:* no hard-coded confidence remains (`grep -rn "0.93" src`).

### P1 — polish judges will notice

**5. Consistent, honest status everywhere.** One small status component for voice: idle → listening (pulsing) → transcribing (spinner) → understood (shows transcript) → asking next question. Same pattern on `/asha` and `/anm/enquiry`. Every error message says what to do next.

**6. Real demo audio.** Replace `public/demo-audio/*.wav` (they are test tones, not speech) with 3–4 short fictional recordings: Hindi urgent case, Marathi refer case, code-mixed case. Update any page that references them.

**7. Clean up dead and legacy code paths the judges might open.**
- `/dev/*` pages and `/architecture`: make sure they don't claim Wispr, Whisper, Claude or SMS are working. Label them "planned" or hide them from navigation.
- Remove unused imports and components; no `console.log` in client code.

**8. Mobile and accessibility pass on `/asha`, `/anm/dashboard`, `/anm/enquiry`.** 360 px wide: no horizontal scroll, tap targets ≥ 44 px, readings ≥ 18 px, risk shown by icon + word + colour (never colour alone), visible focus rings, `aria-live="polite"` on the voice prompt.

**9. Docs match reality.** Update `README.md`, `KNOWN_LIMITS.md`, `ARCHITECTURE.md`, `DEMO_CHECKLIST.md`: Sarvam speech-to-text, read-back, extraction and ANM questions are integrated; SMS/IVR, ABHA/FHIR, login and encryption are planned. Remove claims that aren't true. Add one architecture diagram (Mermaid) of the voice → confirm → rules → alert flow.

### P2 — only if time remains

10. SMS fallback stub behind `NOTIFY_PROVIDER` with a clear "demo only, not sent" log; or an escalation timer that marks unacknowledged Urgent alerts as "escalated" after `escalate_at`.
11. Open a pull request from `feat/sarvam-api` into `main` with a summary, screenshots, and the test results.

## 5. Definition of done for the whole prototype

- [ ] `pnpm typecheck`, `pnpm test`, `pnpm lint`, `pnpm build` all pass.
- [ ] Fresh clone + `.env` from `.env.example` + `pnpm dev` works, following only `docs/CONFIGURATION.md`.
- [ ] Demo flow works three times in a row in Chrome on a phone (HTTPS): Hindi urgent visit → instant ANM alert → acknowledge → enquiry question answered by voice.
- [ ] Without a key, the app still runs and says clearly what is off.
- [ ] No hard-coded results, fake numbers, or claims of integrations that don't exist.
- [ ] Every new UI string exists in all five language files.

## 6. How to report back

After each task: what changed (files), how you tested it (commands and results), and anything not done or not verified. Don't say something works unless you ran it.
