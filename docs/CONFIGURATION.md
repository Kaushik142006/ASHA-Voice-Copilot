# Configuring API keys

The app runs without any key: prepared transcripts, typed entry, the rule engine, the ANM dashboard and the enquiry page (rule-based) all work. **Prisma transcription and Timbre read-back require `GNANI_API_KEY`. Sarvam Conversations extraction and enquiries use the separate `SARVAM_API_KEY`. Without keys, browser/device speech and typed entry remain available.**

## 1. Configure the speech and conversation services

1. Create a Gnani Vachana API key for Prisma and Timbre. See <https://docs.gnani.ai>. For Sarvam Conversations, sign in at <https://dashboard.sarvam.ai>.
2. Open **API Keys** and create a key.
3. Share it with teammates privately (password manager or direct message). **Never commit it, paste it in an issue, or put it in a `NEXT_PUBLIC_` variable** — those are sent to the browser.

## 2. Create `.env`

```bash
cp .env.example .env
```

Edit `.env`:

```dotenv
GNANI_API_KEY=your_gnani_key
SARVAM_API_KEY=your_sarvam_key
STT_PROVIDER=prisma
TTS_PROVIDER=timbre
LLM_PROVIDER=sarvam
```

`.env` and `.env.local` are in `.gitignore`. Next.js development and the production startup script read them; `.env.local` takes priority. Prisma and Timbre are the default speech providers. A Sarvam key alone enables the conversation layer, not Gnani speech. Set speech providers explicitly to `sarvam` only to use the legacy Sarvam speech adapters.

`.env` is in `.gitignore`. Restart the server after any change (`Ctrl+C`, then `pnpm dev`) — Next.js reads `.env` only at start.

| Variable | Used by | Without it |
|---|---|---|
| `GNANI_API_KEY` | Prisma transcription and Timbre read-back, server side only | browser/device speech and typed entry |
| `SARVAM_API_KEY` | Sarvam Conversations extraction and enquiries | built-in rule parsers |
| `STT_PROVIDER=prisma` | `/api/stt` — speech → text (`prisma-v3.0`) | browser recognition when available |
| `TTS_PROVIDER=timbre` | `/api/tts` — read-back (`timbre-v3.0`, Kannada Shruthi) | matching-language browser voice when installed |
| `LLM_PROVIDER=sarvam` | `/api/extract` (spoken visit → fields) and `/api/query` (ANM question → search filter) | built-in rule parsers |

Sarvam never decides the risk level. Risk always comes from the deterministic rule engine in `src/lib/risk/`.

## 3. Check the key works

Start the app (`pnpm dev`), then in another terminal:

```bash
curl -s -H 'Content-Type: application/json' \
  -d '{"transcript":"BP ek sau tees by pachasi, bleeding nahi hai","language":"hi"}' \
  localhost:3000/api/extract
```

Expect `"provider":"sarvam"` and `"bp_systolic":130,"bp_diastolic":85`.

```bash
curl -s -H 'Content-Type: application/json' \
  -d '{"question":"Urgent cases in Shirur this week"}' \
  localhost:3000/api/query
```

Expect `"parser":"sarvam"` and an answer built from visit records.

Text-to-speech, then speech-to-text on the result (a full round trip):

```bash
curl -s -H 'Content-Type: application/json' -d '{"text":"बीपी एक सौ बावन बाय एक सौ चार","language":"hi"}' localhost:3000/api/tts \
  | python3 -c "import sys,json,base64; open('check.wav','wb').write(base64.b64decode(json.load(sys.stdin)['audioBase64']))"
curl -s -F audio=@check.wav -F language=hi localhost:3000/api/stt
```

Expect a transcript such as `BP 152/104`.

Optional Python check (needs `pip install sarvamai`): `python3 scripts/sarvam_check.py`.

## 4. Test voice in the browser

- Use **Chrome** (desktop or Android). The microphone only works on `http://localhost` or **HTTPS**.
- On a phone, an ordinary HTTP LAN address does not provide a secure microphone context. Use the HTTPS deployment URL or an HTTPS tunnel you configure. Do not bypass certificate warnings.
- `public/demo-audio/*.wav` contain test tones, not speech; a speech service should return an empty transcript for them. Record real clips to test.

## 5. Docker

`docker compose up --build` reads optional `.env` and `.env.local` files at runtime (`.env.local` wins). With neither file or any keys, the full local/browser/manual core flow works. Environment files are not copied into the image.

## Troubleshooting

| Symptom | Check |
|---|---|
| "Speech service unavailable" | Server terminal: a `[/api/stt]` line with an error. `503 … not configured` means the selected provider key (`GNANI_API_KEY` by default) is missing or the server wasn't restarted. |
| `Sarvam STT failed (401/403)` | Key is wrong, expired or out of credits. |
| Mic button does nothing / permission error | Not on localhost or HTTPS; or browser mic permission is blocked (lock icon → Microphone → Allow). |
| Read-back is silent | The selected TTS service is unavailable and no matching-language browser voice is installed. |
| `/api/query` says `"parser":"rules"` | `LLM_PROVIDER` isn't `sarvam`, or the call failed — `parserError` in the response says why. |

## Security notes

- The key is used only in server route handlers (`src/app/api/*`). It is never sent to the browser.
- Audio is sent to Gnani for transcription by default (or the explicitly selected provider) and not stored by this app. Use **fictional data only**; sign-in is a demo identity picker, not real authentication.
- Configured service requests may spend provider credits. Don't expose a keyed dev server publicly for long (stop ngrok after testing).

## Optional Supabase repository

With no Supabase variables, the Node process shares an in-memory fictional dataset. It resets on restart; it is suitable for the keyless Docker demo, not durable Vercel storage.

For your own **demo** project, apply migrations `001_initial_schema.sql`, `002_repository_and_realtime.sql` and `003_demo_household_metadata.sql` in that order. Set `SUPABASE_URL` (or `NEXT_PUBLIC_SUPABASE_URL`) and `SUPABASE_SERVICE_ROLE_KEY` only in local/server environment settings. A partially configured database produces a visible error; failed writes never fall back silently to memory. The service-role key must never use a `NEXT_PUBLIC_` name.

Run `pnpm db:seed` to validate the fictional seed without contacting a service. Run `ALLOW_DEMO_SEED=true pnpm db:seed --apply` to upsert it into your configured demo project. This deliberately updates the fixed fictional seed IDs; use a separate project from any real data. The seed has 25 women, four ASHAs, five villages and 100 visits across the previous 60 days; risk levels and reasons come from the same deterministic rules as new visits. `demo_consent` is only fictional scenario metadata, not a legal consent record.

Verified against a hosted project (2026-11-28): seed applied, confirm and acknowledge, and realtime to the dashboard in about 1 s. The demo identity picker is not production authentication. Do not enter real patient information.

## Demo sign-in, roles and limits

Every page and API needs a sign-in. `/login` lists the fictional identities: the four ASHAs, and the ANM, medical officer and administrator. The field (ASHA) side and the supervisor side are signed in separately, so one laptop can demo both. This is a demo identity picker, **not production authentication**.

- An ASHA sees and submits only her own women's visits. The server takes her identity from the session, never from the request.
- `/anm/*`, `/api/anm/*` and `/api/query` need a supervisor sign-in. `/api/dev/reset` needs the administrator, and it only works in keyless memory mode.
- Speech and model routes allow `RATE_LIMIT_PER_MINUTE` (default 30) requests per minute per user. The counter lives in server memory, so on Vercel each warm instance counts separately.
- Sessions are signed with `SESSION_SECRET`. If unset, the secret is derived from the server-only Supabase key; with neither (keyless Docker) a fixed local value is used. On Vercel, set `SESSION_SECRET` to a long random value, for example `openssl rand -base64 32`.

## Telegram alerts (optional)

New **Refer** and **Urgent** alerts are sent to the ANM's Telegram when the ANM picks
"Telegram" as the notification channel in Settings. Delivery status (sent / failed with
reason) is stored on the alert and shown on the case. Without the variables below the
option is disabled and alerts appear on the dashboard only.

1. In Telegram, open @BotFather, send `/newbot`, and keep the token it gives you.
2. Send any message to your new bot from the ANM's Telegram account.
3. Put `TELEGRAM_BOT_TOKEN` in `.env` (hidden input, never paste it into chat), then find
   the chat id: `curl -s "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/getUpdates"` and
   read `message.chat.id`. Set it as `TELEGRAM_CHAT_ID`.
4. Optionally set `APP_BASE_URL` so the message links to the case (`/anm/alerts?alert=<id>`).

The message holds only what the ANM needs to act on (name, village, readings, reasons, ASHA)
and is marked as fictional demo data. Production would use SMS/IVR (needs TRAI DLT registration).

## Deploying to Vercel

1. Import the GitHub repo in Vercel (framework: Next.js; the defaults are fine).
2. In Project → Settings → Environment Variables, add the same values as your `.env`:
   `SARVAM_API_KEY`, `STT_PROVIDER`, `TTS_PROVIDER`, `LLM_PROVIDER`, `SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, plus:
   - `SESSION_SECRET`: a long random string (`openssl rand -hex 32`);
   - `APP_BASE_URL`: the deployed URL, so Telegram messages link to the case;
   - `ENABLE_EXPERIMENTAL_COREPACK=1`, so Vercel uses the pinned pnpm version.
3. Deploy. `NEXT_PUBLIC_*` values are built into the page, so redeploy after changing them.
4. Check: open `/login` on a phone over HTTPS, sign in as an ASHA, and confirm an urgent visit.
   It should appear on `/anm/dashboard` in under 1 s, and in Telegram.

The in-memory rate limit is kept per serverless instance, so it is approximate on Vercel.

## Optional Bhashini speech-to-text (task 3.8)

Set `STT_PROVIDER=bhashini`, `BHASHINI_USER_ID`, `BHASHINI_ULCA_API_KEY` and `BHASHINI_PIPELINE_ID` in server environment settings. Obtain an approved pipeline from your Bhashini account; never paste keys into chat or use `NEXT_PUBLIC_` for them. Leave them blank for the keyless browser/manual flow. In Docker use the same environment variables (Compose forwards them).

The server performs the documented ASR config call, selects the matching language service ID, and sends the WAV to the returned, validated Dhruva endpoint. Config credentials are cached briefly; audio/transcripts are not cached. Requests have a 7.5 s combined config/inference deadline. Returned errors do not expose upstream bodies or credentials. Without credentials, with an unsupported pipeline, on timeout or on empty speech, the worker falls back to browser recognition or typing; no canned transcript is substituted.

**Vercel compatibility:** the browser converts its MediaRecorder clip to mono 16 kHz PCM WAV before uploading to Bhashini. The server validates the WAV bytes. No FFmpeg executable or server transcoder is required. This is a deliberate replacement for the roadmap's proposed server-side WebM conversion. Sarvam continues to accept the original MediaRecorder format.

Contract tests cover language/service selection, request bytes, missing credentials, empty output and untrusted callback rejection. A real Bhashini account and human speech test are still required before describing this integration as live or claiming dialect accuracy.

Implementation references: [config request](https://bhashini.gitbook.io/bhashini-apis/pipeline-config-call/request-payload), [config response](https://bhashini.gitbook.io/bhashini-apis/pipeline-config-call/response-payload), [ASR compute request](https://bhashini.gitbook.io/bhashini-apis/pipeline-compute-call/request-payload), [ASR response](https://bhashini.gitbook.io/bhashini-apis/pipeline-compute-call/response-payload).


## Current speech pipeline: Prisma → Sarvam Conversations → Timbre

Set `GNANI_API_KEY` in your local `.env.local` or Vercel server environment. Get your key from your own Gnani dashboard; never paste it into chat. Default speech providers are now `STT_PROVIDER=prisma` and `TTS_PROVIDER=timbre`. `GNANI_TTS_MODEL=timbre-v3.0` selects the current REST voice catalog; Kannada defaults to `Shruthi`. Override with `GNANI_TTS_VOICE_KN` only using a voice from that model's catalog. Sarvam remains the extraction/conversation layer. Old speech adapters are retained only for an explicit provider selection.

Prisma uploads are true mono 16 kHz PCM WAV, short clips under 30 seconds, with the visit language plus English as hints. Transcribe mode produces digits for measurement checks. Truncated transcripts are refused. Timbre receives deterministic, locally formatted read-back text and returns WAV; no model may rewrite a measurement. Missing credentials or failed audio produce a visible device-voice indicator; they are never labelled Timbre. Device voices vary by browser and may sound less natural.

Docker now loads optional `.env` and `.env.local` at runtime automatically (local takes precedence). A fresh clone without either file still starts with `docker compose up --build`. To explicitly test keyless mode on a machine with keys saved, use `ASHA_BASE_ENV_FILE=/dev/null ASHA_ENV_FILE=/dev/null docker compose up --build`. No environment file enters the image. Restart/recreate after changing keys.

Readings are collected first, followed by symptoms. After each described symptom the assistant asks if there is anything else; an explicit no finishes symptom capture without erasing already recorded symptoms. Review reads the summary once. The review mic listens directly for a named correction or exact confirmation; only the read-back button repeats the full record. A correction clears the check box and does not save a visit.

Official contracts: [Prisma REST](https://docs.gnani.ai/api/STT/speech-to-text), [Timbre REST](https://docs.gnani.ai/api/TTS/tts-inference), [Timbre voice catalog](https://docs.gnani.ai/api/TTS/available-voices). No live Gnani verification or native-speaker approval is claimed until credentials and listening tests are available.
