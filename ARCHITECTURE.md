> Legacy architecture notes: the current worker flow uses browser speech APIs and a bounded local extractor. Paid provider adapters, production notifications and authenticated storage described below are not verified integrations. See README.md and KNOWN_LIMITS.md for implemented behavior.

# ASHA Voice Copilot — Architecture

> **Flags only. Does not diagnose.**

## Overview

ASHA Voice Copilot is a voice-first health-record assistant for India's ASHA (Accredited Social Health Activist) workers. An ASHA speaks a home visit in her language; the system transcribes it, extracts structured health data, reads it back for confirmation, runs deterministic risk rules, and alerts the supervising ANM in real time.

```
ASHA speaks → STT → LLM Extract → Read-back Confirm → Risk Engine → Alert ANM
                                        ↑ correction loop
```

---

## Directory Layout

```
src/
├── app/
│   ├── (asha)/asha/         # Mobile PWA routes for ASHA workers
│   ├── (anm)/anm/           # ANM dashboard routes
│   ├── api/                 # Next.js route handlers (webhooks, sync, etc.)
│   └── dev/                 # Dev tools — design system, lab, demo
│
├── components/
│   ├── ui/                  # Shared design-system components
│   ├── asha/                # ASHA-specific components (voice recorder, readback)
│   └── anm/                 # ANM-specific components (alert panels, maps)
│
├── lib/
│   ├── risk/                # ★ Risk engine — deterministic, never LLM
│   ├── i18n/                # next-intl config, locale types
│   ├── stt/                 # SttAdapter + Mock + Wispr/Sarvam/Whisper stubs
│   ├── llm/                 # ExtractAdapter + Mock + Claude stub
│   ├── tts/                 # TtsAdapter + Mock (Web Speech) + Sarvam stub
│   ├── notify/              # NotifyAdapter + Mock + Telegram/Twilio stubs
│   ├── db/                  # Supabase client, Zod schemas, TypeScript types
│   ├── offline/             # Dexie (IndexedDB) offline queue
│   ├── voice/               # Voice recording utilities
│   └── utils.ts             # cn() helper
│
├── messages/
│   ├── en.json              # English
│   ├── hi.json              # Hindi
│   ├── mr.json              # Marathi
│   ├── kn.json              # Kannada
│   └── ta.json              # Tamil
│
└── types/                   # Shared TypeScript types

supabase/
├── migrations/              # SQL migrations
└── seed.sql                 # Mock data seed
```

---

## Layer Architecture

### 1. Adapter Pattern (External Services)

Every external service sits behind an interface. All have a `Mock` implementation that runs with **zero API keys**. Provider is switched via `ENV` flags:

| Interface | ENV flag | Mock | Real stubs |
|---|---|---|---|
| `SttAdapter` | `STT_PROVIDER` | `MockSttAdapter` | Wispr, Sarvam, Whisper |
| `ExtractAdapter` | `LLM_PROVIDER` | `MockExtractAdapter` | Claude |
| `TtsAdapter` | `TTS_PROVIDER` | `MockTtsAdapter` (Web Speech) | Sarvam |
| `NotifyAdapter` | `NOTIFY_PROVIDER` | `MockNotifyAdapter` | Telegram, Twilio |

```typescript
// Example: swap provider by env
const stt = createSttAdapter(); // reads STT_PROVIDER from env
const result = await stt.transcribe(audioBlob, "mr");
```

### 2. Risk Engine (`src/lib/risk/`)

**The LLM never judges risk.** Risk is computed by a pure, deterministic TypeScript function:

```typescript
evaluateVisit(record: VisitRecord): RiskResult
// Returns { level: "Normal" | "Refer" | "Urgent", reasons[], ruleVersion }
```

Thresholds live in `thresholds.ts` with the comment:
> ⚠️ Verify against current MoHFW/PMSMA before use.

**Defaults (rule_version 1.0):**
- **Urgent** — BP ≥ 160/110, OR Hb < 7, OR danger symptom (headache, bleeding, reduced fetal movement)
- **Refer** — BP ≥ 140/90, OR Hb 7–9.9
- **Normal** — otherwise. Hb 10.0–10.9 returns Normal + "MILD_ANAEMIA_ADVISE_IFA" note

### 3. Voice Pipeline

```
1. ASHA records audio (MediaRecorder API)
2. SttAdapter.transcribe() → raw transcript
3. ExtractAdapter.extract() → structured JSON fields
4. Risk Engine evaluates fields → RiskResult
5. TtsAdapter.speak() reads back key numbers in ASHA's language
6. ASHA confirms (or corrects → loop back to step 3)
7. Visit saved to Dexie (offline) + Supabase (when online)
8. If risk != Normal → Alert created → NotifyAdapter.send() to ANM
```

**Non-negotiable: no alert is created until ASHA confirms the read-back.**

### 4. i18n

`next-intl` with 5 locales: `en`, `hi`, `mr`, `kn`, `ta`. Locale persists in a cookie. All UI strings are in `src/messages/{locale}.json`. **No hardcoded strings anywhere in components.**

### 5. Data / Offline

- **Online**: Supabase (Postgres + Realtime + Auth)
- **Offline**: Dexie (IndexedDB) queue — visits recorded offline sync when connection restores
- Each visit has a `client_id` UUID for idempotency (safe to re-submit)
- RLS policies on all Supabase tables (sketched in migration, to be enabled with real auth)

### 6. UI Rules

| Rule | Implementation |
|---|---|
| Risk = icon + word + color | `RiskBadge` component (never color alone) |
| Levels | Normal (green ✓), Refer (amber ⏱), Urgent (red ⚠) |
| Numbers ≥ 18px on mobile | `.medical-num` class + `tabular-nums` |
| No diagnostic language | "flagged", "refer", "high-risk reading" only |
| Disclaimer | "Flags only. Does not diagnose." on result & case screens |

---

## Running Locally (Zero API Keys)

```bash
cp .env.local.example .env.local  # all providers default to "mock"
npm install
npm run dev        # → http://localhost:3000
npm test           # → vitest unit tests
```

Open `/dev/design-system` to preview all components in all 5 locales.

---

## Shared Mock Data

| Entity | Value |
|---|---|
| ANM | Sunanda Jadhav |
| PHC | Rampur |
| ASHAs | Rupali Patil (mr), Lakshmi Gowda (kn), Meena Devi (hi), Selvi Murugan (ta) |
| Patients | Sunita Shinde (7m, 135/88, Hb 8.2 → Refer), Anita Pawar (8m, 152/104, headache → Urgent), Kavita Kamble (5m, 118/76, Hb 11.2 → Normal), Pooja Jadhav (6m, Hb 6.4 → Urgent) |
| Villages | Rampur, Shirur, Wadgaon, Nimgaon, Kharda (all near Pune) |
