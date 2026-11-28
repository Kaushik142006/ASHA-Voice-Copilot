# Roadmap implementation status

No remote pushes are allowed until the requested work and checks are complete (user instruction).

## Phase 0 — stabilise and integrate

- [x] 0.1: Verified `origin/feat/sarvam-api` is nine commits ahead of `origin/main`; fast-forwarded local `main` to `20434a2`. B25 is already included in that commit. Baseline: 112 tests passed. Remote PR/merge is intentionally deferred until final publication.
- [x] 0.2: Removed seven unreferenced ASHA screen files, their reducer/query helper, and the unused referral-copy module (2,729 lines). Import scan finds no references; production build, including lint and TypeScript validation, passed. Existing tests cover the retained worker flow.
- [x] 0.3 implementation: Installed `.github/workflows/prototype-check.yml` for every push/PR with typecheck, tests, lint, build and keyless Compose smoke checks. YAML parsed/formatted successfully with Prettier. Remote activation/run remains unverified until publication; this is intentionally not represented as a green GitHub run.
- [ ] 0.4: Production and Docker startup checks for ASHA, ANM dashboard and enquiry.

The earlier in-progress Sarvam transport is preserved at local branch `codex/sarvam-transport-wip` (`8029570`); it has not been pushed or represented as verified. The roadmap branch is the baseline for this work, avoiding duplicate implementations.

## External inputs and verification

- Supabase project and server-side credentials: awaiting user setup; no values should be pasted into chat.
- Hosting target: asked whether Hugging Face Spaces or Vercel should be used.
- Telegram bot/chat setup: not configured or tested.
- Clinician verification and native-speaker review: cannot be fabricated or marked complete by automated tests.
- Human voice recordings with consent: not supplied; generated audio must be labelled synthetic.
- Sarvam credits are finite; no claim of permanently free inference will be made.

## Updated deadline scope (user confirmation)

Vercel + Supabase. User creates the accounts and sets local/Vercel variables; no secret values are requested in chat. Until the Supabase URL is supplied, use the memory repository and local Docker. Complete Phases 0, 1, 2, 3, then Telegram task 5.2 and Phase 8. Phase 4 is limited to a demo role picker, reset protection and Sarvam rate limiting. Phases 6 and 7 are deferred.

Hard acceptance: a public fresh checkout must run with `docker compose up --build` and no `.env`, Supabase, or Sarvam key; visit capture, explicit confirmation, rules and ANM alerts must work using memory storage and browser/manual fallbacks. Supabase/Sarvam activate only when configured.
