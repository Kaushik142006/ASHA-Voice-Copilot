# ASHA Voice Copilot

A working hackathon prototype for recording a pregnancy visit during an ASHA home visit. It opens without accounts, secret keys or an `.env` file. Use **fictional information only**: this demo has no authentication and is not ready for patient care.

## Start with one command

With Docker Desktop or Docker Engine + Compose installed:

```sh
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). It opens the ASHA workspace at `/asha`. The supervisor view is at `/anm/dashboard`. No API keys are required. The first build downloads public dependencies; subsequent starts use the image cache.

## Run locally without Docker

Use Node 24 and pnpm 11.25.0:

```sh
npm install -g pnpm@11.25.0
pnpm install --frozen-lockfile --ignore-scripts
pnpm dev
```

For a production preview, including the service worker:

```sh
pnpm build
pnpm start
```

Only the production preview registers the offline service worker. Use localhost or HTTPS for microphone access and service workers. Opening an HTTP LAN address on an Android phone does not provide a secure microphone context.

## What works

- Responsive ASHA home, patient selection with household details, visit capture, read-back, targeted correction, explicit confirmation, results and visit history.
- English, Marathi, Hindi, Kannada and Tamil interface dictionaries. Native-language copy still needs native-speaker review.
- Real browser speech recognition where the browser supports the selected language. The consent notice explains that the browser may send audio to its speech service. Browser support, network access, microphone permission and installed text-to-speech voices affect this path.
- Guided voice entry asks for missing measurements individually. A bare number is accepted only in response to a specific field question. Spoken confirmation accepts a small, explicit list of yes/no commands; ambiguity never saves a visit.
- Four clearly labelled prepared transcripts work without speech services or keys. They pass through the same bounded local extractor, validation, rules, correction and persistence code as typed or spoken transcripts.
- Manual numeric entry and local deterministic warnings work without network access after the shell has been cached. Speech is not claimed to work offline. No raw audio is queued by the new worker screen.
- IndexedDB stores drafts and confirmed visits. A visit is reported saved only after its local transaction commits. Failed uploads remain queued; retry retains the same client ID.
- The Node demo server receives confirmed visits, computes risk again, creates demo alerts and exposes them to the ANM dashboard. The dashboard polls for changes and supports acknowledgement, referral and closing a case. No SMS or automated emergency call is sent.
- Main dashboard counts and case history use stored demo records rather than decorative fixed numbers. Server seed records are fictional. The ASHA history shows visits saved in that browser.

The prototype **flags and escalates; it never diagnoses**. Risk thresholds remain in `src/lib/risk/thresholds.ts`. Existing symptom severity rules differ from the original concept in several places; see [KNOWN_LIMITS.md](KNOWN_LIMITS.md). All require clinician verification before any field use.

## Verify the build

```sh
pnpm typecheck
pnpm test
pnpm lint
pnpm build
```

Tests cover existing risk thresholds, native digits, prepared transcripts, negation, conflicting values, contextual replies, the guided voice confirmation sequence with simulated speech events, atomic local saving, failed uploads, server confirmation and idempotency. Simulated speech events test application control flow; they do not establish live recognition accuracy.

See [DEMO_CHECKLIST.md](DEMO_CHECKLIST.md) for a demo under three minutes, [FRONTEND_REVIEW.md](FRONTEND_REVIEW.md) for this upgrade's scope, and [KNOWN_LIMITS.md](KNOWN_LIMITS.md) for remaining work.

## Data and dependencies

The new ASHA screen uses React, Next.js, Dexie/IndexedDB, the browser's speech APIs and a bounded local extractor. It does not need a paid model. No confidence percentages are invented for browser transcripts. Legacy provider adapters and development pages remain in the repository; they are not evidence of verified Wispr, Sarvam, Whisper, LLM or SMS integration in the new worker flow.

The server demo store is shared across routes in one Node process. It resets when that process restarts and is unsuitable for multiple server replicas. Browser records survive a server restart, but already received records are not automatically replayed into a reset server. Use a durable authenticated database before a pilot. A public deployment must continue to use fictional data.

An optional GitHub Actions template is in `docs/ci/prototype-check.yml.example`. Copy it to `.github/workflows/prototype-check.yml` using an account with workflow permission to run the full checks and Docker smoke test in CI. The available push credential cannot activate workflows.

The optional live link, YouTube recording and pitch PDF are separate submission artifacts. Their submission is not automated by this repository.
