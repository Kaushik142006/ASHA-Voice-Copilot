# Roadmap implementation status

Earlier roadmap work was merged into `main`. The additional requested tasks below are on local branch `codex/tasks-3.6-and-7.5`, based on `origin/main` at `66649b2`; they have not been pushed or deployed.

## Phase 0 — stabilise and integrate

- [x] 0.1: Verified `origin/feat/sarvam-api` is nine commits ahead of `origin/main`; fast-forwarded local `main` to `20434a2`. B25 is already included in that commit. Baseline: 112 tests passed. Remote PR/merge is intentionally deferred until final publication.
- [x] 0.2: Removed seven unreferenced ASHA screen files, their reducer/query helper, and the unused referral-copy module (2,729 lines). Import scan finds no references; production build, including lint and TypeScript validation, passed. Existing tests cover the retained worker flow.
- [x] 0.3 implementation: Installed `.github/workflows/prototype-check.yml` for every push/PR with typecheck, tests, lint, build and keyless Compose smoke checks. YAML parsed/formatted successfully with Prettier. Remote activation/run remains unverified until publication; this is intentionally not represented as a green GitHub run.
- [x] 0.4: Production build passed (with existing lint warnings). 119 tests passed. Local standalone core-flow smoke passed (222 ms delivery). Docker build and Compose startup passed; `/asha`, `/anm/dashboard`, `/anm/enquiry` loaded. Full no-env/default-provider Docker smoke passed (227 ms delivery), including refusal before confirmation, deterministic Urgent flag, idempotent visit/alert, and persisted acknowledgement. Container inspection: no Sarvam key, `.env`, or `.env.local`. Client-asset secret scan: 47 assets, zero matches.
- Live Sarvam verification: Conversations extraction, Bulbul TTS and Saaras STT each returned HTTP 200 using one fictional text and synthetic speech clip. No key values were printed. This proves the API path, not Android microphone or dialect accuracy.
- Startup fixes include runtime env loading, keyless browser fallback, bounded speech requests, a truthful local extractor, source labels in all five languages, and a repeatable smoke script. Docker's first startup exposed a smoke-script readiness race; adding a bounded readiness wait fixed it and the test was rerun successfully.

The earlier in-progress Sarvam transport is preserved at local branch `codex/sarvam-transport-wip` (`8029570`); it has not been pushed or represented as verified. The roadmap branch is the baseline for this work, avoiding duplicate implementations.

## External inputs and verification

- Supabase project and server-side credentials: awaiting user setup; no values should be pasted into chat.
- Hosting target: Vercel, confirmed by the user; project setup pending.
- Telegram (5.2): verified live 2026-11-28 (urgent visit → message in 3.5 s, delivery status stored in Supabase).
- Clinician verification and native-speaker review: cannot be fabricated or marked complete by automated tests.
- Human voice recordings with consent: not supplied; generated audio must be labelled synthetic.
- Sarvam credits are finite; no claim of permanently free inference will be made.

## Updated deadline scope (user confirmation)

Vercel + Supabase. User creates the accounts and sets local/Vercel variables; no secret values are requested in chat. Until the Supabase URL is supplied, use the memory repository and local Docker. Complete Phases 0, 1, 2, 3, then Telegram task 5.2 and Phase 8. Phase 4 is limited to a demo role picker, reset protection and Sarvam rate limiting. Phases 6 and 7 are deferred.

Hard acceptance: a public fresh checkout must run with `docker compose up --build` and no `.env`, Supabase, or Sarvam key; visit capture, explicit confirmation, rules and ANM alerts must work using memory storage and browser/manual fallbacks. Supabase/Sarvam activate only when configured.

## Phase 1 — repository and persistence

- [x] 1.1 implementation: migration 002 adds assessment/delivery/settings fields, scoped read policies, service-only atomic confirmation and acknowledgement functions, UUID audit rows, row publication and metadata-only broadcast invalidation. No patient data is broadcast publicly.
- Local PostgreSQL 17 validation: migrations 001 + 002 applied successfully. Transaction tests passed for confirmation requirement, idempotency, worker ownership, audit, acknowledgement, ASHA/ANM read scopes and denial of anonymous/direct writes. Test fixtures roll back. Hosted Supabase Auth and websocket delivery remain unverified until project configuration; local compatibility stubs do not simulate them.

- [x] 1.2 implementation: typed memory/Supabase repository with atomic save/update RPCs, explicit configuration errors and paginated reads. No database error silently changes storage. Six repository contract tests passed; TypeScript passed. Memory acknowledgement is idempotent and writes before/after UUID audit entries. Hosted database behavior remains pending setup.

- [x] 1.3 implementation: confirmation, acknowledgement, dashboard, enquiry and reset routes now use the repository; removed best-effort anon Supabase writes and hardcoded demo phone dispatch. Server computes risk, checks worker assignment and reports storage/delivery status honestly. All 125 existing/current tests and TypeScript passed before adding an additional worker-assignment endpoint check.

- [x] 1.4 implementation: shared fictional seed (`makeDemoSeed`), one patient list for ASHA and ANM views, migration 003, `pnpm db:seed` (validate) and `ALLOW_DEMO_SEED=true pnpm db:seed --apply`.
- [x] 1.5 implementation: live updates. Keyless/Docker: server hub on `globalThis` plus `/api/events` Server-Sent Events. Supabase configured: browser subscribes to the migration-002 broadcast `records-changed` on `asha-demo-records` (no patient data). Both re-fetch through the API, with a 30 s poll and a tab-visible refresh as fallback. The browser-side hub is removed. Verified keyless: smoke PASS, SSE received VISIT_CONFIRMED and ALERT_STATUS_CHANGED, and the dashboard showed the urgent toast and badge without reloading.
- [x] 1.6 implementation: audit rows (UUID, actor, action, before/after) are written by the repository in memory and by the 002 RPCs in Postgres, in the same transaction as the change. A contract test pins this down.
- Checks: tsc OK, 129 tests passed, lint has one pre-existing warning (middleware), production build OK.
- Pending on the user: a Supabase project with migrations 001–003 applied, and keys set in local `.env` and Vercel. Hosted realtime under 1 s and restart durability are verified only after that.

## Phase 2 — nothing hard-coded or fake

- [x] 2.1 Reports: 7/30/60-day per-village visits, high-risk alerts, open alerts, average time to acknowledge and coverage from records (`src/lib/anm/stats.ts`, unit-tested). Real CSV of the same figures; Print / PDF; "Data as of".
- [x] 2.2 Map: villages placed by stored lat/lng and coloured by live open alerts, with the open cases per village; drawer actions save.
- [x] 2.3 ASHAs: visits today/this month, last active (latest synced visit), alerts raised/open. No fake online status.
- [x] 2.4 Settings: saved through `/api/anm/settings` (memory or Supabase `settings`) and applied to new alerts. Verified: saving 5 min made the next urgent alert escalate at +5 min.
- [x] 2.5 Architecture page lists every integration as Live, Demo or Planned; no Wispr, WhatsApp or SMS claims. `/dev/lab` and `/dev/design-system` return 404 in production unless `ENABLE_DEV_PAGES=true`; `/dev/demo` stays.
- [x] 2.6 Sweep: ANM name, facility, alert badge, field ASHA identity, enquiry examples and rule thresholds come from records or the risk engine.
- Checks: tsc OK, 134 tests, production build OK, keyless smoke PASS, screens checked in the browser.

## Phase 3 — voice reliability

- [x] 3.1 Already in place from Phase 0: Sarvam (8 s timeout) → browser speech → typing, with a "via" chip. Kept as is.
- [x] 3.2 The last transcript the speech service returned is shown under the current question ("Heard: …").
- [x] 3.3 An uncertain symptom that would raise the rule-engine level if present must be answered yes/no. Guided voice asks it once; the review screen blocks saving (button and voice confirm) until answered. Tested in jsdom.
- [x] 3.4 Speech confidence is only stored when the provider returns one; no invented 0.93/0.88/0.95.
- [x] 3.5 Kannada and Tamil numbers 1–199, including joined forms and "nooru"; Kannada/Tamil "and" accepted between BP numbers. Native review: **pending**, tracked in `docs/NUMBER_WORDS_REVIEW.md`.
- [ ] 3.6 Real demo recordings: recorder and permission exports implemented; four team recordings and listening review still needed.
- [x] 3.7 Enquiry answers translated with Sarvam (mayura:v1) into the question's language and read aloud in it. If a number changes or the service fails, English is shown with a note. Verified live in Hindi and Marathi.
- [x] 3.8 adapter implemented (see additional tasks below). Live verification needs ULCA credentials; browser WAV conversion avoids a server transcoder.
- Checks: tsc OK, 156 tests, production build OK, keyless smoke PASS.

## Phase 4 — deadline scope: demo sign-in, reset protection, rate limit

- [x] Demo sign-in (`/login`): pick a fictional ASHA or supervisor. Sessions are HMAC-signed httpOnly cookies, separate for the field and supervisor sides. Not Supabase Auth.
- [x] Middleware: `/asha` needs an ASHA sign-in and `/anm/*` a supervisor sign-in (signed-out users are redirected to `/login`). APIs return 401 or 403 by side and role.
- [x] Identity from the session: confirm uses the session's ASHA, and a mismatched body is refused (403). Alert actions record the signed-in supervisor. Settings are per supervisor. `/api/field/data` returns only the ASHA's own women and her visits' alert status. ASHA greeting, avatar and name come from the session.
- [x] `/api/dev/reset`: administrator only, and still refused in Supabase mode.
- [x] Rate limit: 30 requests per minute per user on stt, tts, extract, correct and query (in memory, per instance).
- [x] Fix: a build that had `NEXT_PUBLIC_SUPABASE_URL` fixed in at build time, run without server keys, now stays in memory mode instead of failing.
- Checks: tsc OK, 157 tests, keyless production smoke PASS (sign-in required, reset admin-only, ASHA-scoped, rate-limited, full core flow), browser check against Supabase (ANM and ASHA sign-in, Lakshmi sees only her 6 women in Shirur).
- Not done: 4.4 consent records, 4.5 security headers.

## Additional requested tasks — 2026-11-28

- 3.6 preparation: `/dev/recordings` records a willing team member locally with four fictional scripts, public-publication permission, a pseudonym, WAV download and SHA-256-linked permission metadata. Removed the old sine-wave fixtures and generator. `recordings:check` correctly reports four missing pairs; task completion awaits the team's human recordings and listening review. Three WAV/script unit tests and TypeScript passed. No synthetic audio is represented as human speech.
- Scope added by user: 3.8 (optional Bhashini STT), 7.2 (rule verification matrix), 7.5 (record-derived impact panel). Other deferred tasks are unchanged.

- 3.8 implementation: optional Bhashini ASR adapter, server-only discovery/compute credentials, language service selection, validated Dhruva callback, 7.5 s deadline, and browser PCM WAV conversion compatible with Vercel. Real-audio errors no longer fall back to mock transcripts. Nine targeted tests and TypeScript passed; Bhashini live-account and real-microphone verification remain pending.

- 7.2 implementation: `/anm/rules` now derives its matrix from threshold constants and lists exact executable case IDs, source sections/pages, mapping gaps, and unfilled clinician/date fields. Checked the official 2010 MoHFW ANC PDF visually at printed pages 18, 29 and 37. No clinical thresholds changed. Identified unresolved source differences for isolated headache/vision symptoms, the app's Hb referral/advisory split and the exact systolic urgent cutoff. Removed the unsupported “NHM compliance” claim. Rule versions are read from saved visits on alert badges/drawers. 36 matrix/engine traceability tests and TypeScript passed. Clinician and current-guideline approval remain pending.

- 7.5 implementation: dashboard response/coverage panel with 7/30/60-day windows. Computes median recorded-visit-to-first-acknowledgement (including upload delay), urgent acknowledgements within 10 min, and unique registered women visited. Denominators and still-open windows are shown; overdue unacknowledged alerts count as not met, empty denominators show no value, and invalid acknowledgements never improve scores. All inputs come from one API snapshot and show its timestamp/stale state. Seven metric tests and TypeScript passed. Fictional process measures are not presented as health outcomes.

### Final checks for the additional tasks

- 219 tests passed, including recorder permission/microphone-denial UI checks; TypeScript passed.
- Production build passed. Lint passed with existing unused-code/hook warnings; no claim of a warning-free baseline.
- Keyless production smoke passed on port 3003: sign-in required, admin-only reset, ASHA ownership, rate limit, explicit confirmation, deterministic Urgent alert, idempotency and persisted acknowledgement (87 ms delivery in this run).
- Browser checks: recorder scripts/disabled controls; dashboard 7-day versus 30-day measures; rule-matrix source gaps, pending reviewer fields and successful JSON download. Team speech recording and live Bhashini are not covered by these checks.
- Scanned 61 client assets: zero exact matches for configured server secret values. No secret values were printed.
- Fresh keyless Docker rebuild/start passed; full smoke passed (44 ms delivery in this run). Container inspection confirmed no Sarvam, Bhashini or Supabase credentials and no `.env`/`.env.local`. These delivery times are local test observations, not pilot targets or service guarantees.


## Gnani voice and Kannada review correction update — 2026-11-29

- Started from latest GitHub main `7d32390` (eight upstream commits incorporated, including symptom collection, complaint capture and sync changes).
- Default speech is now Prisma v3.0 REST + Timbre v3.0 REST, with server-only `GNANI_API_KEY`; Sarvam Conversations remains the extraction/enquiry layer. Kannada selects the model-compatible Shruthi voice. Audio requests use real WAV, explicit language hints and bounded timeouts. Truncated transcripts and invalid audio are refused. No live Gnani request is claimed: a key was not available locally.
- Guided capture collects readings, asks about symptoms, asks for a description after an exact yes, retains each complaint, and waits for an explicit no before review. No does not erase previously stated symptoms. Uncertain danger signs retain their separate clarification step.
- First review reads once. The review mic listens without re-reading; explicitly named corrections update the values immediately and clear the checkbox. Only the read-back button repeats the full summary. Tested Kannada month 3 → 4 and romanised “grabhaniya thingalu 5”, preserving BP and Hb, with no pre-confirmation save.
- Kannada read-back separates upper/lower BP numbers, uses native-script numerical wording, and the checkbox says “ನಾನು ಈ ಮಹಿಳೆಯ ವೈಟಲ್ಸ್ ಪರಿಶೀಲಿಸಿದ್ದೇನೆ.” Device-voice fallback is visibly labelled, and cancelled audio callbacks cannot reopen the mic.
- Local end-of-turn monitoring stops a recording after a spoken pause; silence is not sent as a fabricated transcript. Manual stop and the duration cap remain available.
- Docker loads optional local environment files at runtime, without embedding them in the image; no-env startup remains supported. Configuration parsing verified the existing local Sarvam key loads without printing it; no Gnani key was present.

### Verification for the Gnani and Kannada update

- 256 tests across 27 files passed, including symptom yes → description → no, immediate Kannada/romanised month corrections, no replay on mic taps, no save before confirmation, provider contracts, silence handling and cancelled playback callbacks. Production build passed; lint passed with existing warnings.
- Final keyless production and rebuilt Docker smoke both passed: scoped sign-in, explicit confirmation, deterministic Urgent alert, no duplicate visits/alerts, persisted ANM acknowledgement. Docker inspection confirmed Gnani, Sarvam and Supabase keys were absent for this run.
- Browser verification: Kannada Lakshmi identity, all readings, explicit no-other-symptoms, review page with the new checkbox and visible device-voice fallback; manual month correction 3 → 4 preserved 120/80 and Hb 5.5. Spoken corrections were exercised by automated component tests, not a human microphone recording.
- Client asset scan found no exact matches for configured server secrets. Updated pitch PDF text includes Prisma/Timbre; one-page rendering inspected.
- Remaining external validation: live Gnani credentials/audio, native-speaker pronunciation review, realistic courtyard noise and clinician rule approval. No claim of completed live-provider or field validation.
