# Speech benchmark commands

Requires Node 22+, npm dependencies from the repository lockfile, and `npx tsx`. Live audio normalization uses `ffmpeg` when available; without ffmpeg, input must already be mono 16 kHz PCM WAV. The runner reads provider credentials from process environment and quietly loads `.env.local` then `.env` for local use. It never prints credential values. Do not commit local env files.

## 1. Keyless full dry run

```sh
npx tsx scripts/benchmark/run.ts --dry-run --manifest evaluation/manifest.dry-run.json --providers all --langs hi,mr,kn,ta --seed 20261129
```

The manifest has 40 examples per language. Every provider has its own mock adapter. Dry-run writes per-clip STT output, mock WAVs for each TTS adapter, summary, report and listener sheet under a timestamped `evaluation/results/` directory. Mock audio is a tone, and mock STT echoes the reference text: these results verify the harness only and are not speech quality evidence.

Flags: `--dry-run`; `--providers all` or comma-separated adapter IDs (`gnani-prisma-v3,sarvam-saaras-v4,bhashini-dhruva-asr,gnani-timbre-v3,sarvam-bulbul-v3,bhashini-dhruva-tts`); `--langs hi,mr,kn,ta`; `--limit N`; `--seed N`; `--extractor local|sarvam`; `--allow-cloud-upload`; `--synthetic-live`.

## 2. Record fictional scripts

Follow [RECORDING_GUIDE.md](./RECORDING_GUIDE.md). Use only fictional JSONL utterances, adult volunteers, pseudonymous speaker IDs and written consent. Name each WAV `<lang>_<speaker-pseudonym>_<script-id>.wav`, e.g. `kn_spk02_kn-04.wav`. Store per-speaker consent in a local `consent.json` (never commit it):

```json
{
  "spk02": {
    "recordingConsent": true,
    "thirdPartyProcessingConsent": false,
    "licenseApproved": false
  }
}
```

## 3. Build a recording manifest

```sh
npx tsx evaluation/scripts/build_manifest.ts --input evaluation/recordings --consent evaluation/recordings/consent.json --out evaluation/manifest.live.json
```

The helper rejects filenames with no matching fictional script and missing recording consent. Cloud evaluation stays disabled unless each entry has `cloud_upload_licensed: true`, which requires both third-party-processing consent and the licence check.

## 4. Live comparison

Review corpus permissions and speaker consent first, then mark only permitted manifest records `cloud_upload_licensed:true`. Live runs require an explicit upload flag:

```sh
npx tsx scripts/benchmark/run.ts --manifest evaluation/manifest.live.json --providers all --langs hi,mr,kn,ta --extractor local --allow-cloud-upload --seed 20261129
```

Unset keys cause a provider-specific skip reason in `summary.json`; all configured calls have a 25-second deadline and one retry. The optional Sarvam common extractor uses the app adapter backed by `sarvam-105b-conversations`:

```sh
npx tsx scripts/benchmark/run.ts --manifest evaluation/manifest.live.json --providers all --langs hi,mr,kn,ta --extractor sarvam --allow-cloud-upload
```

The local deterministic extractor remains the default and isolates STT differences. Provider response records are scrubbed for credential-like fields and saved under `raw/`; synthesized audio is saved under `audio/`. Results do not contain API keys.

## 5. Synthetic voice-to-text check

This generates audio only from the fictional scripts, then sends that generated audio to configured STT providers. It is labelled `synthetic, not real speech evidence`:

```sh
npx tsx scripts/benchmark/run.ts --manifest evaluation/manifest.dry-run.json --synthetic-live --allow-cloud-upload --providers all --langs hi --limit 1
```

No public-corpus clip may be used in synthetic mode; only IDs present in the repository's fictional JSONL scripts are accepted. This can consume provider credits.

## 6. Blind listening

Share `listener_blind.csv` and its referenced `audio/` files with listeners, but do not share `voice.csv` or `summary.json` until ratings are complete. Listeners fill naturalness (1–5) and the numbers they hear. The private `voice.csv` maps blinded IDs to providers. TTS timings measure REST first audio byte and full response time; providers without streaming endpoints are not reported as streaming TTFB.

## 7. Tests

```sh
npm test -- --run evaluation/tests
npm test
npx tsc --noEmit
```

See [PROVIDER_RESEARCH.md](./PROVIDER_RESEARCH.md) for language/API facts, pricing, metric definitions, limitations and licence notes. The app risk engine is the only source of urgent rules; no benchmark “winner” is declared without adequate real, speaker-diverse evidence.
