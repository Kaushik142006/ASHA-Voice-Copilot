# Roadmap implementation status

No remote pushes are allowed until the requested work and checks are complete (user instruction).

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
- Telegram bot/chat setup: not configured or tested.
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
