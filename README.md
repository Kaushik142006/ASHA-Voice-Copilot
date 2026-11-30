# ASHA Voice Copilot

A voice-first assistant for ASHA workers recording pregnancy home visits. The ASHA speaks the visit in Hindi, Marathi, Kannada, Tamil or English. The app reads the numbers back, she confirms, and deterministic rules flag the visit as Normal, Refer or Urgent. Refer and Urgent visits reach the supervising ANM's dashboard right away, and her Telegram if it is configured.

> **Flags only. Does not diagnose.** Hackathon prototype. Use **fictional information only**. The sign-in is a demo identity picker, not production authentication.

## Start with one command (no keys needed)

```sh
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080). You are asked to **sign in as** a fictional ASHA or supervisor. The field and supervisor sides are signed in separately, so one browser can show both. With no `.env` file, records are kept in server memory, and speech uses the browser or typing.

## Run without Docker

Use Node 24 and pnpm 11.25.0:

```sh
pnpm install --frozen-lockfile --ignore-scripts
cp .env.example .env     # optional: add keys, see below
pnpm dev                 # or: pnpm build && pnpm start (needed for offline mode)
```

Use localhost or HTTPS: the microphone and the offline service worker need a secure origin.

## Optional services

Each one switches on only when its variables are set. Setup, checks and troubleshooting are in [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

| Service | What it adds | Without it |
|---|---|---|
| **Gnani speech** (`GNANI_API_KEY`) | Prisma v3 transcription and Timbre v3 read-back, including a Kannada voice | Browser recognition/device voice or typing, explicitly labelled |
| **Sarvam AI** (`SARVAM_API_KEY`) | Conversations field extraction, ANM enquiries and translated answers | Built-in extractor and query rules |
| **Supabase** (4 variables) | Durable Postgres storage, audit log, live updates over Supabase Realtime | Server memory (reset on restart) and live updates over Server-Sent Events |
| **Telegram** (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`) | New Refer and Urgent alerts sent to the ANM's Telegram, with the delivery status saved on the alert | Alerts appear on the dashboard only |

Risk levels **always** come from the rule engine in `src/lib/risk/`. AI services only turn speech into text, text into fields, and questions into search filters.

## What works

**ASHA (field) side, `/asha`**
- Sees only her own women. Chooses the woman, checks her identity against household details, then speaks or types the visit.
- Guided voice in the visit language: one question asks for all readings at once (month, BP, Hb). One follow-up asks only for what is still missing. Then one open question asks about danger signs ("any problem today, like bleeding, severe headache…? If nothing, say no"). Problems outside the danger-sign list (stomach pain, fever, burning urine) are kept as "other complaints" in her words plus an English label for the ANM; they never change the risk flag, and one that sounds like a danger sign is asked as yes/no. The last thing the speech service heard is shown. An uncertain danger symptom has to be answered yes or no before saving.
- Read-back, targeted correction of one value, then explicit confirmation. Nothing is saved or sent until she confirms.
- Kannada and Tamil number words from 1 to 199 are understood, along with native digits and negation ("no bleeding").
- Offline: drafts and confirmed visits are stored in IndexedDB and uploaded later, and retries never create a duplicate. Speech itself needs the network.
- Interface in 5 languages.

**ANM (supervisor) side, `/anm`**
- Dashboard with live alerts (about 1 s). Acknowledge, refer and close cases; the ASHA sees the status.
- Case details with readings, reasons, the transcript, an escalation countdown and the Telegram delivery status.
- Reports for 7, 30 or 60 days by village, with CSV and print. A village map, an ASHA activity list and a page listing the rules.
- Enquiry: ask a question by voice or text in any of the 5 languages and get an answer from the records, in that language.
- Settings per supervisor: escalation minutes and notification channel.

**Safety and roles**
- Demo sign-in with signed cookies. APIs check the side and role. Only an administrator can reset the demo. Sarvam calls are rate-limited (30 per minute per user).

## Checks

```sh
pnpm typecheck && pnpm test && pnpm lint && pnpm build
node scripts/smoke-core.mjs     # against a running keyless server
```

Over 160 unit and route tests cover the risk rules, extraction, negation, numbers in each language, guided voice, offline saving, idempotent confirmation, sign-in and scoping, stats, translation checks and Telegram messages. CI runs these, plus a keyless Docker smoke test (`.github/workflows/prototype-check.yml`).

## More

- [ARCHITECTURE.md](ARCHITECTURE.md): how it fits together.
- [KNOWN_LIMITS.md](KNOWN_LIMITS.md): what is not done or not verified.
- [DEMO_CHECKLIST.md](DEMO_CHECKLIST.md): the 3-minute demo script and backup plan.
- [docs/PROTOTYPE_ROADMAP.md](docs/PROTOTYPE_ROADMAP.md) and [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md): roadmap and per-task notes.


### Additional prototype checks

- Open `/dev/recordings` to record the four fictional speech scenarios locally. Download the WAV and permission JSON for each; see `public/demo-audio/README.md`. Run `pnpm recordings:check` after team review. Until then it intentionally reports missing recordings.
- Optional Bhashini speech-to-text: server settings and live-verification limits are in `docs/CONFIGURATION.md`.
- `/anm/rules` contains source/page references and test IDs with clinician review clearly pending.
- The dashboard response/coverage panel uses confirmed visits and first acknowledgements, with explicit date windows and denominators. These fictional process metrics are not measured health impact.


### Pitch PDF

The current one-page submission pitch is `docs/pitch/ASHA-Voice-Copilot-pitch.pdf`; its editable text source is `docs/pitch/pitch.html`. Rebuild with `python3 scripts/build-pitch-pdf.py` (requires ReportLab and Arial fonts; `--font-dir` selects their directory). It covers the problem, users, dependencies/failure plans and proposed launch. Reports have a separate **Print / PDF** action using the selected stored-record date range.
