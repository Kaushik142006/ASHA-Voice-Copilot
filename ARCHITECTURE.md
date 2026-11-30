# ASHA Voice Copilot: architecture

![System architecture](docs/architecture.webp)

> **Flags only. Does not diagnose.** The AI services never decide risk.

## Flow

```mermaid
flowchart LR
  A[ASHA speaks the visit] --> S{Speech to text}
  S -->|Gnani Prisma v3.0| T[Transcript]
  S -->|fallback: browser speech| T
  S -->|fallback: typing| T
  T --> X[Extract fields<br/>built-in extractor + Sarvam]
  X -->|disagree or missing| Q[Ask that field again]
  Q --> X
  X --> SY[Ask symptoms; yes describes; no finishes]
  SY --> R[Read back<br/>Gnani Timbre v3.0 or browser voice]
  R -->|correct one value| X
  R -->|ASHA confirms| L[(IndexedDB<br/>saved on device)]
  L -->|online, same client_id| C["/api/visits/confirm"]
  C --> E[Rule engine<br/>Normal / Refer / Urgent]
  E --> DB[(Supabase Postgres<br/>or server memory)]
  DB -->|Refer / Urgent| AL[Alert + audit row]
  AL --> RT[Live update<br/>Supabase Realtime or SSE]
  RT --> D[ANM dashboard]
  AL --> TG[Telegram Bot API<br/>if configured]
  D -->|acknowledge / refer / close| DB
  DB --> F[ASHA sees alert status]
```

## Building blocks

| Part | Where | Notes |
|---|---|---|
| Field app | `src/components/field/FieldWorkspace.tsx`, `src/lib/field/` | Guided voice, read-back, correction, a yes/no gate for uncertain danger symptoms, offline queue (Dexie), 5 languages |
| Rule engine | `src/lib/risk/` | Pure TypeScript, unit-tested. Thresholds in `thresholds.ts` need clinician verification. The server recomputes risk; it never trusts the client |
| Speech | `src/lib/stt`, `src/lib/tts`, `/api/stt`, `/api/tts` | Gnani Prisma/Timbre when `GNANI_API_KEY` is set, otherwise browser speech or manual entry. Kannada uses Timbre Shruthi. The active read-back provider is labelled; live Gnani validation is pending a key |
| Extraction | `src/lib/llm`, `src/lib/field/numbers.ts` | Built-in extractor (labelled BP/Hb/months, native digits, number words, negation) cross-checked with Sarvam. A disagreement is asked again, never picked silently |
| Repository | `src/lib/db/repository.ts` | `MemoryRepository` (keyless) or `SupabaseRepository` (service role, server only). Confirm and acknowledge are atomic RPCs with an audit row (migration 002) |
| Live updates | `src/lib/realtime/` | Supabase broadcast `records-changed` (no patient data in it) or `/api/events` SSE. Clients re-fetch through the API, with a 30 s poll as backup |
| Notifications | `src/lib/notify/telegram.ts` | Sent once, when an alert is created and the ANM's channel is Telegram. `sent` or `failed` (with reason) is stored on the alert |
| Enquiry | `/api/query`, `src/lib/query/` | Sarvam turns the question into filters; the answer is computed from records, translated with `mayura:v1`, and shown in English instead if any number changed |
| Sign-in and roles | `src/middleware.ts`, `src/lib/auth/` | Demo identity picker with HMAC-signed httpOnly cookies, one per side. APIs are checked by side and role. Speech/model routes are rate-limited |

## Data

Postgres schema in `supabase/migrations/001–003`: facilities, villages, profiles, ASHAs, beneficiaries, visits, alerts, settings and audit_log. Read policies are scoped by role. Writes go only through server-side functions. A fictional seed is loaded with `ALLOW_DEMO_SEED=true pnpm db:seed --apply`.

Each visit has a `client_id` from the device, so a retried upload never creates a second visit or alert.

## Integrations status

| Integration | Status |
|---|---|
| Gnani Prisma STT / Timbre TTS | Implemented and contract-tested; live voice validation pending a Gnani key |
| Sarvam Conversations / translation | Live when keyed; legacy speech adapters available by explicit selection |
| Browser speech fallback | Live (depends on the browser and its installed voices) |
| Supabase storage + Realtime | Live when keyed |
| Telegram alerts | Live when keyed and chosen in Settings |
| Automatic escalation to a medical officer | Planned (the countdown is shown; nothing is sent when it ends) |
| SMS / WhatsApp / IVR | Planned (SMS needs TRAI DLT registration) |
| Bhashini ASR | Optional adapter implemented; credentials/live verification pending |
| ABDM / FHIR export | Planned |
| Wispr, Whisper, Claude adapters | Legacy code paths, not part of the tested flow |


The dashboard's response/coverage panel computes figures from one confirmed-record snapshot. It includes offline delay, distinguishes waiting urgent windows from missed ones, and reports unique registered women visited. `/anm/rules` exposes implemented thresholds, source references, mapping gaps and pending clinician review. `/dev/recordings` captures human demo WAVs locally and downloads publication-permission metadata; it never uploads recordings itself.
