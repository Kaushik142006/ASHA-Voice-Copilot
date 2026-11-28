# Roadmap implementation status

No remote pushes are allowed until the requested work and checks are complete (user instruction).

## Phase 0 — stabilise and integrate

- [x] 0.1: Verified `origin/feat/sarvam-api` is nine commits ahead of `origin/main`; fast-forwarded local `main` to `20434a2`. B25 is already included in that commit. Baseline: 112 tests passed. Remote PR/merge is intentionally deferred until final publication.
- [x] 0.2: Removed seven unreferenced ASHA screen files, their reducer/query helper, and the unused referral-copy module (2,729 lines). Import scan finds no references; production build, including lint and TypeScript validation, passed. Existing tests cover the retained worker flow.
- [ ] 0.3: Install CI workflow locally. Remote activation/run can happen only after the final authorised push and requires workflow permission.
- [ ] 0.4: Production and Docker startup checks for ASHA, ANM dashboard and enquiry.

The earlier in-progress Sarvam transport is preserved at local branch `codex/sarvam-transport-wip` (`8029570`); it has not been pushed or represented as verified. The roadmap branch is the baseline for this work, avoiding duplicate implementations.

## External inputs and verification

- Supabase project and server-side credentials: awaiting user setup; no values should be pasted into chat.
- Hosting target: asked whether Hugging Face Spaces or Vercel should be used.
- Telegram bot/chat setup: not configured or tested.
- Clinician verification and native-speaker review: cannot be fabricated or marked complete by automated tests.
- Human voice recordings with consent: not supplied; generated audio must be labelled synthetic.
- Sarvam credits are finite; no claim of permanently free inference will be made.
