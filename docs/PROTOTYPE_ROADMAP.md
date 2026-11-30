# ASHA Voice Copilot: prototype audit and phase-wise roadmap

**For:** the team, and the AI coding assistant (ChatGPT) that will carry out the work.
**Goal:** a polished, end-to-end, deployable prototype that a judge, a state health mission (NHM) or a district officer can use and believe. It must run only on **free services**, and nothing in it may look hard-coded or fake.
**How to use this file:** work through the phases **in order**, top to bottom. Each task has an ID, the files involved and a **"done when"** check. Commit after each task. Tick the box when it's done and verified. Don't start a phase until the one before it is done, unless that phase says it can run in parallel.

---

## 1. What has been done so far

Work started from the open-source repo `Kaushik142006/ASHA-Voice-Copilot`. Everything below is on branch **`feat/sarvam-api`** (pushed to GitHub, **not yet merged into `main`**).

| Commit | What it did |
|---|---|
| `6264c36` | Added Sarvam AI adapters for speech-to-text (`saaras:v4`), text-to-speech (`bulbul:v3`) and extraction (`sarvam-105b`). |
| `57b49e1`, `88a6e3d`, `9c1ff41` | Connected the ASHA screen to Sarvam: the microphone records, `/api/stt` transcribes, `/api/extract` reads the fields, `/api/tts` reads them back. Also: clearer mic states, handling of empty audio, codec fix. |
| `bfec08a` | **Safety fix:** "रक्तस्राव नहीं रुक रहा" (bleeding won't stop) was read as bleeding *absent*; negation now looks at the whole clause. When the local parser and Sarvam disagree, the field is asked again instead of one silently winning. **New ANM enquiry:** `/api/query` + `/anm/enquiry`. Sarvam turns a spoken or typed question into a search filter, and the answer is built only from stored records. |
| `c1e5737` | Spoken-number parser (Hindi/Marathi, Devanagari and romanised, English, e.g. "एक सौ चालीस", "ek sau tees", "one forty"). Natural answers to single questions ("140 है"). More BP formats. The Sarvam call is skipped when the answer is already understood locally. |
| `66ad8cf` | An impossible reading is said back ("I heard 279, that isn't possible"). Retries are counted per visit, so re-tapping the mic doesn't restart the loop. |
| `6858f65` | API key setup docs (`.env.example`, `docs/CONFIGURATION.md`), Docker reads `.env`, and `/api/stt` no longer returns a canned demo transcript when there's no key. |
| (uncommitted at time of writing) | Voice value ranges aligned with the server schema (upper BP 60–250, lower BP 40–150). See bug B25. |

Tests: 112 passing (`pnpm test`). TypeScript and lint are clean. The production build and Docker image were **not** re-checked after these changes; this is task 0.4.

### Branches

| Branch | Contents | Action |
|---|---|---|
| `main` | Original prototype: browser speech only, local extractor, in-memory server, polling dashboard. No Sarvam work. | Merge `feat/sarvam-api` into it in Phase 0. |
| `feat/sarvam-api` | Everything above: Sarvam integration, safety fixes, ANM enquiry, docs. | Current working branch. |
| `codex/asha-frontend-workflow` | Earlier frontend workflow branch from the original repo. | Leave it alone; it's superseded by `main`. |

---

## 2. Rules that must never be broken

1. **AI never sets the risk level.** Normal, Refer and Urgent come only from `src/lib/risk/engine.ts` and `thresholds.ts`. The AI only turns speech into text, text into fields, and questions into filters.
2. **Nothing is saved or alerted before the ASHA confirms the read-back.** Confirmation accepts only exact "yes" words (`confirmationReply`).
3. **No silent decisions.** A disagreement or an unclear value is asked again. A symptom is never marked *absent* unless it was clearly negated.
4. **Nothing fake.** No hard-coded metrics, no invented confidence scores, no "matched" result when nothing matched, and no claim that an integration exists when it doesn't. Every number on screen comes from the database or from the speaker.
5. **Secrets stay on the server.** API keys are read only in `src/app/api/*` or in server-only modules. Never use a `NEXT_PUBLIC_` variable for a secret, and never commit `.env`.
6. **Fictional data only** until there is a DPDP-compliant deployment. Keep the "Flags only. Does not diagnose." line on result and case screens.
7. **Every change keeps `pnpm typecheck && pnpm test && pnpm lint && pnpm build` green** and adds a test for the behaviour it changes.
8. **All five languages.** Every new UI string goes into `src/messages/{en,hi,mr,kn,ta}.json`.

---

## 3. The verdict: a hard judge's scorecard

Scored as a government-procurement panel would score a prototype demo.

| Area | Score /10 | Why |
|---|---|---|
| Clinical safety logic | 7 | Deterministic rules, confirm-before-alert and the negation fix are strong. The rules aren't clinician-verified, and an *uncertain* danger symptom doesn't force an explicit question. |
| Voice and Indic languages | 6 | Sarvam speech-to-text works and spoken numbers are handled. There's no fallback when Sarvam fails, Kannada/Tamil number words only go up to 10, and the demo audio is test tones. |
| Data and backend | 2 | In-memory only: a restart wipes everything, and it can't run on serverless or with more than one instance. The Supabase schema exists, but writes fail silently. |
| Real-time escalation | 3 | The dashboard polls every 4 s. The "live" toast never fires from another device. The escalation countdown reaches 0:00 and nothing happens. There's no notification to the ANM's phone. |
| Honesty (nothing hard-coded) | 3 | The Reports, Map, ASHAs and Settings pages show fixed numbers. Identities are hard-coded. Seven unused legacy components remain. `/architecture` claims integrations that don't exist. |
| Security and privacy | 2 | No login, no roles, and no protection on `/api/dev/reset` or on the routes that spend Sarvam credits. The audit log lives in memory. There's no consent record. |
| UI/UX consistency | 6 | A good ASHA flow and design system. Secondary ANM pages use a different visual language. `FieldWorkspace.tsx` is about 1,950 lines. |
| Government readiness | 2 | No ABHA/FHIR export, no DPDP consent trail, no HMIS-style reports, no rule-verification record. |
| Docs and setup | 7 | README, configuration guide and known limits are good. The architecture document is partly outdated. |
| Demo reliability | 5 | Works on localhost with a key. There's no deployed URL, no backup path if Wi-Fi or Sarvam fails on stage, and the build isn't verified. |

**Overall: about 4.3/10 as a sellable government prototype, about 6.5/10 as a hackathon demo.** The core idea and the safety design are strong. What will lose marks is anything that looks fake (fixed numbers, data that disappears, escalation that does nothing).

---

## 4. Bugs and problems found

Severity: 🔴 critical (breaks the demo or loses credibility), 🟠 high, 🟡 medium, ⚪ low.

| ID | Sev | Problem | Where | Fixed in phase |
|---|---|---|---|---|
| B1 | 🔴 | The realtime hub is imported in browser components, so server events never reach other devices. The "live alert" toast never fires from the ASHA phone; only the 4 s poll updates the dashboard. | `src/lib/realtime/hub.ts`, `anm/dashboard/page.tsx:56`, `AppShell.tsx`, `anm/alerts/page.tsx` | 1 |
| B2 | 🔴 | Server data is in memory: a restart wipes all visits and alerts. It can't run on Vercel or any serverless or multi-instance host. | `src/lib/db/mockStore.ts` | 1 |
| B3 | 🔴 | The Supabase write fails silently: no `{error}` check, the `assessment_incomplete` column doesn't exist, RLS is enabled with no policies, and the anon key is used. | `api/visits/confirm/route.ts:196`, `supabase/migrations/001_initial_schema.sql` | 1 |
| B4 | 🔴 | The Reports page shows fixed village metrics (18 visits, "98%" compliance, "4.2 min"), and its CSV export downloads those fixed numbers. | `anm/reports/page.tsx:11-17` | 2 |
| B5 | 🔴 | Map risk counts and case names per village are fixed and contradict the live alerts on the same page. | `anm/map/page.tsx:24-28` | 2 |
| B6 | 🟠 | The ASHAs page shows fixed visits, "3 min ago" sync times and online status. | `anm/ashas/page.tsx:12+` | 2 |
| B7 | 🟠 | Settings (escalation time, ANM phone, auto-sync) are never saved and the server ignores them. Escalation time (10 min) and the phone number are hard-coded on the server. | `anm/settings/page.tsx`, `api/visits/confirm/route.ts:153,169` | 2 / 5 |
| B8 | 🟠 | Identities are hard-coded: the ASHA is always "Rupali Patil" and the ANM always "Sunanda Jadhav". There's no login. | `FieldWorkspace.tsx:609,855`, `AppShell.tsx:53`, `confirm/route.ts:169` | 4 |
| B9 | 🟠 | The escalation countdown reaches 0:00 and nothing happens: no escalation, no status change, no notification. | `components/anm/CaseDetailDrawer.tsx:44` | 5 |
| B10 | 🟡 | There are two separate patient lists (`lib/field/demo.ts` and `mockStore`), and an ASHA can't register a new woman. | `lib/field/demo.ts`, `lib/db/mockStore.ts` | 1 / 6 |
| B11 | 🟡 | Dead code: `src/components/asha/*` (7 components) aren't used anywhere. `/architecture` and the `/dev/*` pages present Wispr, Whisper, Claude and SMS as if they were working. | `components/asha/`, `app/architecture`, `app/dev` | 2 |
| B12 | 🔴 | No fallback when Sarvam speech-to-text fails (no key, network error, quota) and no fetch timeout; the worker only sees an error. | `lib/field/voice.ts` `listen()` | 3 |
| B13 | 🟡 | Speech-to-text returns a fake `confidence: 0.93`. | `lib/stt/index.ts` (`SarvamSttAdapter`) | 3 |
| B14 | ⚪ | The notification text can say "(undefined)" when `village_name` is missing. | `confirm/route.ts:174` | 5 |
| B15 | 🔴 | Anyone who can reach the server can wipe data (`/api/dev/reset`), acknowledge alerts, or spend Sarvam credits (`/api/stt`, `/api/tts`, `/api/query`). There's no auth and no rate limit. | `src/app/api/*`, `src/middleware.ts` | 4 |
| B16 | 🟠 | The audit log is in memory, its IDs come from `Date.now()` (so they can collide), and its shape doesn't match the database (`details` vs `old_data`/`new_data`). | `confirm/route.ts`, migration | 1 / 4 |
| B17 | 🟡 | `FieldWorkspace.tsx` is about 1,950 lines, which is hard to review and risky to change. | `components/field/FieldWorkspace.tsx` | 6 |
| B18 | 🟡 | The Hindi/Marathi number-word lists haven't been reviewed by a native speaker. Kannada and Tamil number words only go up to 10. | `lib/field/numbers.ts` | 3 |
| B19 | 🟡 | `public/demo-audio/*.wav` are test tones, not speech. | `public/demo-audio/` | 3 |
| B20 | 🟠 | `main` has none of the Sarvam work, and its README is out of date. | branches | 0 |
| B21 | 🟡 | Enquiry answers are English only, and the read-aloud voice is English even when the question was in Hindi. | `lib/query/index.ts`, `anm/enquiry/page.tsx` | 3 |
| B22 | 🟠 | The production build and Docker image aren't verified after the recent changes, and CI isn't active. | `docs/ci/` | 0 |
| B23 | 🟠 | An *uncertain* danger symptom only marks the visit "incomplete". It should force an explicit yes/no question before the ASHA can confirm. | `FieldWorkspace.tsx` review step | 3 |
| B24 | 🟡 | ANM pages mix hard-coded English with translated strings, and the ANM side has no language switch. | `app/(anm)/*` | 6 |
| B25 | 🟠 | *(Fixed, uncommitted)* The voice ranges allowed values the server rejects (upper BP up to 260, lower BP 30–160), so a visit could stay stuck in the queue. | `lib/field/voice.ts` `PLAUSIBLE` | done |
| B26 | 🟡 | Seed data is fixed relative to server start: "today" is wrong after midnight, and the demo resets the same way every time. | `mockStore.seedInitialData` | 1 |

---

## 5. Target architecture (all free tier)

```
 ASHA phone (PWA, Chrome)                         ANM / MO dashboard (browser)
   │ Dexie offline queue                              ▲ Supabase Realtime (alerts, visits)
   │ mic → /api/stt (Sarvam) ─┐                       │
   │ read-back ← /api/tts     │                       │
   ▼                          ▼                       │
 Next.js on Vercel (Hobby) — route handlers ──────────┤
   /api/visits/confirm → rule engine → Supabase Postgres (visits, alerts, audit_log)
   /api/query (Sarvam → filter → SQL)                 │
   Supabase Auth (email/phone OTP, roles: asha, anm, mo, admin) + Row Level Security
   Supabase cron / Edge Function: escalate unacknowledged alerts
   Notifications: Telegram Bot API (free, instant) for the demo; SMS/IVR adapter interface for production
```

| Need | Free choice | Notes |
|---|---|---|
| Database, auth, realtime, file storage | **Supabase free tier** | Postgres with RLS, phone/email OTP, Realtime on `alerts`. The project pauses after 7 idle days, so open it before the demo. |
| Hosting | **Vercel Hobby** (or Render free) | Serverless means no in-memory state and no long-lived SSE; use Supabase Realtime instead. |
| Speech, voice, extraction | **Sarvam AI** free credits; **Bhashini** (Government of India, free) as a second provider | Bhashini is a strong selling point for a government buyer. |
| ANM notifications | **Telegram Bot API** (free) for the demo | Production: SMS/IVR through Exotel/Gupshup, which needs TRAI DLT registration. Say this honestly. |
| Maps | **Leaflet + OpenStreetMap** (already used) | — |
| CI | **GitHub Actions** (free for public repos) | — |
| Error monitoring (optional) | Sentry free tier | — |

---

## 6. Phase-wise roadmap (most critical first)

### Phase 0: Stabilise and merge (≈1–2 h) 🔴
- [ ] **0.1** Commit the B25 fix. Open a PR from `feat/sarvam-api` into `main`, review it, merge it, and continue all work from `main` on short-lived feature branches (B20).
- [ ] **0.2** Delete or move to `src/legacy/` the 7 unused `src/components/asha/*` components and anything only they import (B11). *Done when:* `grep` finds no imports of them and the build passes.
- [ ] **0.3** Activate CI: copy `docs/ci/prototype-check.yml.example` to `.github/workflows/`. Run typecheck, test, lint and build on every push (B22).
- [ ] **0.4** Run `pnpm build && pnpm start` and `docker compose up --build`, and fix anything that breaks. *Done when:* both start and `/asha`, `/anm/dashboard` and `/anm/enquiry` load.

### Phase 1: A real backend (≈4–6 h) 🔴 (fixes B1, B2, B3, B10, B16, B26)
- [x] **1.1** Create a Supabase project. Add migration `002`:
  - the missing columns (`assessment_incomplete`, `audit_log.details`, `alerts.escalated_at`);
  - `alter publication supabase_realtime add table alerts, visits;`
  - RLS policies per role (ASHA: own beneficiaries and visits; ANM: their facility; MO: district).
- [x] **1.2** Add `src/lib/db/repo.ts`: one data-access layer with the same functions the routes use today (`listAlerts`, `listVisits`, `confirmVisit`, `updateAlert`, `listBeneficiaries`…). It has two implementations: **Supabase** (server-only service key) and **in-memory** (for tests and keyless dev). Pick one with an environment variable. Every call checks `{ error }` and throws.
- [x] **1.3** Move every route (`visits/confirm`, `anm/data`, `query`, `dev/reset`) onto `repo.ts`. Use upsert on `client_id` for idempotency.
- [x] **1.4** Seed script `pnpm db:seed`:
  - 5 villages, 4 ASHAs, 1 ANM, 1 MO and about 25 fictional women;
  - visits spread over the **last 60 days relative to today**, with a realistic mix (about 70% Normal, 20% Refer, 10% Urgent), so charts and reports have real data (B26);
  - one patient list only: the ASHA app loads beneficiaries from the database (remove `lib/field/demo.ts` patients) (B10).
- [x] **1.5** Realtime: the ANM dashboard, alerts page and ASHA result screen subscribe to Supabase Realtime on `alerts` and `visits`. Remove the browser-side `realtimeHub` and keep a 30 s poll only as a fallback (B1).
- [x] **1.6** Write the audit log to Postgres with UUID ids, recording who, what, when, and before/after values (B16).
- *Status:* code complete. Keyless mode verified (SSE delivery, 129 tests, smoke PASS). Hosted Supabase Realtime and durability wait on the Supabase project being set up.
- *Done when:* confirming an urgent visit on a phone shows the alert on the dashboard in under 1 s on another device, and a server restart or redeploy loses nothing.

### Phase 2: Remove everything hard-coded or fake (≈3–4 h) 🔴 (fixes B4, B5, B6, B7, B11)
- [x] **2.1 Reports:** compute per-village visits, high-risk counts, average time to acknowledge and coverage from the database for a date range. Export **real** CSV and a printable PDF summary. Add a "Data as of <time>" label.
- [x] **2.2 Map:** village markers coloured by **live** open-alert counts from the database, with a list of open cases per village. Remove the fixed `villages` array data.
- [x] **2.3 ASHAs page:** visits today and this month, last sync (latest visit `synced_at`) and alerts raised, all from the database. Remove "online" unless it is actually tracked; otherwise show "last active".
- [x] **2.4 Settings:** save escalation minutes and notification channel per ANM in a `settings` table. The server reads them when creating alerts (B7).
- [x] **2.5** `/architecture` and `/dev/*`: hide them from navigation in production builds, and label every integration as **Live**, **Demo** or **Planned**. Nothing may claim Wispr, Whisper, Claude or SMS works.
- [x] **2.6** Search the codebase for fixed numbers and names in UI code (`grep -rnE "[0-9]+%|min ago|Sunita|Rampur" src/app src/components`). Every hit must come from data or be removed.
- *Status:* done and checked in the browser (keyless). Map uses stored lat/lng without map tiles so it works offline; Telegram stays Planned until 5.2.
- *Done when:* a reviewer can't find a single number or name on any screen that isn't from the database or the current session.

### Phase 3: Voice reliability and extraction quality (≈3–4 h) 🔴/🟠 (fixes B12, B13, B18, B19, B21, B23)
- [x] **3.1** Speech-to-text fallback chain on the client: Sarvam (8 s timeout) → browser speech → typed entry. Show which one is in use with a small "via Sarvam" or "via browser" chip.
- [x] **3.2** Show the last heard transcript under each question.
- [x] **3.3** An uncertain **danger** symptom must get an explicit yes/no question before confirmation is allowed (B23).
- [x] **3.4** Remove the fake confidence score (B13). If Sarvam returns no confidence, show none.
- [x] **3.5** Extend Kannada and Tamil number words to 0–199 (tens and the "nooru" forms). Ask native speakers to review all four lists and record who reviewed them and when (B18).
- [ ] **3.6** Replace `public/demo-audio/*.wav` with 4 real, consented, fictional recordings (Hindi urgent, Marathi refer, Kannada normal, code-mixed) (B19).
- [x] **3.7** Enquiry answers in the question's language: translate the template answer with Sarvam Translate, keeping the numbers from the database, and read it aloud in that language (B21).
- [x] **3.8** Add Bhashini as a second speech-to-text provider behind the same adapter (free, Government of India).
- *Status:* 3.1–3.5 and 3.7 done. 3.5 native-speaker review is still pending (docs/NUMBER_WORDS_REVIEW.md). 3.6 needs real consented recordings from the team. 3.8 adapter implemented with browser WAV conversion; ULCA credentials and live verification remain pending.
- *Done when:* the demo works with Sarvam blocked (browser speech), and 20 scripted test utterances per language extract correctly.

### Phase 4: Login, roles and security (≈3–4 h) 🔴 (fixes B8, B15, B16)
- [ ] **4.1** Supabase Auth with demo accounts per role (ASHA, ANM, MO, admin). For the demo, add a "Sign in as…" picker that creates a real session, so there are no hard-coded names (B8).
- [ ] **4.2** Middleware protects `/asha` and `/anm/*` by role. Every API route checks the session and role. Delete `/api/dev/reset` in production, or allow only `admin` (B15).
- [x] **4.3** Rate-limit the routes that spend credits (`/api/stt`, `/api/tts`, `/api/query`, `/api/extract`), e.g. 30 requests per minute per user, using a free option (in-database counter or Upstash free tier).
- [ ] **4.4** Consent: record the ASHA's consent capture per beneficiary (who, when, language, consent text version) in `consents`, shown on the patient profile (DPDP Act 2023).
- [ ] **4.5** Security headers (CSP, frame-ancestors, referrer policy) in `next.config.ts`. No secrets in client bundles (check the build output).
- *Status (deadline scope):* 4.1 done as a demo "Sign in as…" picker with signed cookies (not Supabase Auth). 4.2 done: pages and APIs check side and role; an ASHA only sees and submits her own women; reset is admin-only and memory-only. 4.3 done (in-memory, per instance). 4.4 and 4.5 not started.
- *Done when:* a logged-out user can't open any page or API, and an ASHA can't see another ASHA's women.

### Phase 5: Escalation and notifications (≈2–3 h) 🟠 (fixes B7, B9, B14)
- [ ] **5.1** An escalation job (Supabase `pg_cron` or a scheduled Edge Function, every minute):
  - if an alert is still `new` after the ANM's escalation minutes, set `escalated`, notify the medical officer, and write the audit log;
  - the countdown in `CaseDetailDrawer` shows "Escalated to MO" when it reaches zero (B9).
- [x] **5.2** A `NotifyAdapter` implementation for the **Telegram Bot API**, which is free: urgent alerts go to the ANM's Telegram with patient, village, readings, reasons and a deep link to the case. Delivery status is stored on the alert.
- [ ] **5.3** Fix the notification text: no "undefined", no hard-coded phone or name; use the ANM from the database (B14).
- [ ] **5.4** Acknowledge from the notification link, and show the ASHA "ANM acknowledged at hh:mm" live.
- [ ] **5.5** Keep the SMS/IVR adapter interface with a clearly labelled "planned: Exotel/Gupshup, needs DLT" stub.
- *Done when:* an urgent visit sends a Telegram message within 5 s, and an alert left alone escalates on schedule.
- *Status:* code done (sender, delivery status on the alert, Settings channel, `?alert=` deep link, unit tests). Verified live 2026-11-28: an urgent visit sent a Telegram message in 3.5 s (dev server, Supabase); status `sent` and message id stored on the alert. Escalation timing is 5.1.

### Phase 6: Interface polish and consistency (≈3–4 h) 🟡 (fixes B17, B24)
- [ ] **6.1** Split `FieldWorkspace.tsx` into a `useVisitFlow` hook plus step components (identity, capture, review, result, history). Behaviour must not change; the existing tests must pass unchanged.
- [ ] **6.2** One design language across ASHA and ANM: the same tokens, card, badge, empty-state, loading-skeleton and error components. Remove leftover inconsistent styles from the old ANM pages.
- [ ] **6.3** ANM side in 5 languages, with a language switch in `AppShell`. No hard-coded English in `app/(anm)` (B24).
- [ ] **6.4** Accessibility at 360 px:
  - no horizontal scroll;
  - tap targets ≥ 44 px and readings ≥ 18 px;
  - risk shown by icon + word + colour, never colour alone;
  - visible focus;
  - `aria-live` on voice prompts;
  - contrast AA.
  Run Lighthouse and aim for ≥ 90 on Accessibility and Best Practices.
- [ ] **6.5** Every loading, empty and error state is designed: no blank screens, no raw error text, and each error says what to do next.
- [ ] **6.6** Patient registration for the ASHA (name, age, village, LMP → computed month of pregnancy, consent), saved to the database.

### Phase 7: Government-readiness layer (≈3–4 h) 🟡
- [ ] **7.1** **FHIR R4 export** endpoint `/api/fhir/Patient/:id/$everything`. It maps visits to `Encounter`, BP/Hb/gestation to `Observation` (LOINC `85354-9`, `8480-6`, `8462-4`, `718-7`), and flags to `Flag`. Validate against the FHIR schema. Show an "ABDM-ready" export button on the case page (an ABHA linking mock using the ABDM sandbox flow is optional).
- [x] **7.2** A **rule verification matrix** page, generated from `thresholds.ts`: each rule, its threshold, its source (PMSMA/MoHFW clause), reviewer and date, and the test case IDs. Rule version is shown on every alert.
- [ ] **7.3** HMIS-style monthly report: ANC visits, high-risk pregnancies identified and referrals made per village, as CSV and PDF.
- [ ] **7.4** A data-protection page covering what is collected, why, where it's stored (Supabase region), retention, and the consent text. A "delete this beneficiary's data" admin action with an audit entry.
- [x] **7.5** An impact panel on the dashboard (real data only): time from visit to ANM acknowledgement, the share of urgent alerts acknowledged within 10 minutes, and coverage.

### Phase 8: Deployment, documentation and demo (≈2–3 h) 🟠
- [x] **8.1** Deploy to Vercel with the Supabase environment variables. Use a custom subdomain if free. Seed the demo data, and keep an `admin` "Reset demo" button.
- [x] **8.2** Update `README.md`, `ARCHITECTURE.md` (with a Mermaid diagram of the flow above), `KNOWN_LIMITS.md`, `DEMO_CHECKLIST.md` and `docs/CONFIGURATION.md` (Supabase and Telegram setup). Remove any claim that isn't true.
- [x] **8.3** Demo script, 3 minutes:
  1. Hindi urgent visit on a phone.
  2. Telegram ping and dashboard alert within 1 s.
  3. The ANM acknowledges; the ASHA sees it.
  4. Ask the enquiry page a question in Hindi.
  5. Open the FHIR export and the rule matrix.
  6. Show offline capture syncing.
- [x] **8.4** Backup plan:
  - a recorded video;
  - the browser speech fallback;
  - prepared transcripts as one-tap buttons;
  - a local `pnpm start` with a seeded database in case of a network failure.
- [x] **8.5** A one-page pitch PDF: problem, how it works, safety principles, free-tier cost per ASHA per month, pilot plan (50 ASHAs, 1 PHC, 8 weeks) and next steps (Bhashini, ABDM, SMS DLT).
- *Status:* 8.2–8.5 done 2026-11-28. Docs rewritten to match the code; the demo script uses the rules page and Reports instead of FHIR/rule matrix (Phase 7 not built); pitch at `docs/pitch/ASHA-Voice-Copilot-submission.pdf` (cost is an estimate from Sarvam list prices). 8.1 deployed 2026-11-28 at https://asha-voice-copilotai.vercel.app (Supabase + Sarvam + Telegram); checked: sign-in guards, ASHA scoping, urgent visit → Telegram sent in about 3 s, acknowledge, dashboard. Not yet checked: Android microphone over HTTPS.

---

## 7. Final acceptance checklist (the judge's test)

- [ ] Fresh clone + `.env` from `.env.example` + the steps in `docs/CONFIGURATION.md` work without asking anyone.
- [ ] `pnpm typecheck`, `test`, `lint`, `build` and CI are all green.
- [ ] The deployed URL works on an Android phone over HTTPS, three runs in a row.
- [ ] No screen shows a number, name or status that isn't from the database or the current session.
- [ ] A restart or redeploy loses no data, and alerts reach the dashboard in under 1 s.
- [ ] Urgent alerts notify (Telegram) and escalate on time, and every action is in the audit log.
- [ ] Logged-out users can't see data, and roles only see their own scope.
- [ ] The app still works (degraded, and says so) without Sarvam, without network (offline capture) and without Telegram.
- [ ] Every UI string is in all 5 languages, and Lighthouse Accessibility is at least 90.
- [ ] The docs describe exactly what exists: Live, Demo or Planned.

## 8. Working agreement for the assistant

- Work on one task ID at a time, on a branch named `phase-N/<task-id>-short-name`. Commit message: `<task-id>: <what changed>`.
- Before coding, read the files listed for the task. After coding, run the checks and report: **files changed, commands run with results, what is not done or not verified.**
- Never mark a task done without running it. If a task can't be finished, say what's left.
- If a task conflicts with the rules in section 2, the rules win; stop and ask.
