# Speech evaluation harness

Run `python3 evaluation/scripts/make_manifest.py` to build a 160-clip manifest and ten-second silent mock WAVs. Silence is for dry-run only. For actual scoring replace the manifest clip paths with real, consented audio after the licence and API-processing permission checks in `PROVIDER_RESEARCH.md` pass. Keep the JSONL script as fictional ground truth; it is not a clinical dataset.

Install/use `npx tsx` from repository root (Node 20+, ffmpeg on PATH):

```sh
python3 evaluation/scripts/make_manifest.py
npx tsx scripts/benchmark/benchmark.ts --manifest evaluation/manifest.dry-run.json --dry-run
```

Dry-run echoes the reference transcript, so metrics should be perfect; this proves the runner/CSV path only and is not provider evidence. Live run reads keys only from environment: `GNANI_API_KEY`, `SARVAM_API_KEY`, and `BHASHINI_USER_ID`, `BHASHINI_ULCA_API_KEY`, `BHASHINI_PIPELINE_ID`. Unconfigured STT providers are skipped. Bhashini pipeline must expose an ASR callback on the documented Dhruva endpoint. Results are timestamped under `evaluation/results/`; do not commit result audio, transcripts, or secrets.

One frozen local lexical extractor is used for every transcript. This is intentionally deterministic and modest; measure its baseline against the app's rule engine before interpreting clinical task scores. The app deterministic risk engine (`src/lib/risk/engine.ts`) computes urgent flags. This benchmark harness does not call Sarvam Conversations during the provider comparison.

Audio is normalized by ffmpeg to mono 16 kHz PCM WAV. The script retries three times and caches a transcript per provider/clip in memory for the run. Latency currently measures the complete provider request (with retries if any); do not compare retry-inclusive p95 to single-attempt vendor latency. TTS adapters are exposed in the harness work in progress; results summary clearly marks unavailable providers rather than inventing quality scores. Price values and scoring design are documented in `PROVIDER_RESEARCH.md`.

Cloud calls are blocked unless the runner receives `--allow-cloud-upload` and every manifest entry has `cloud_upload_licensed: true`. Only set that field after checking corpus licence, speaker consent, and the specific provider's terms. The generated manifest intentionally sets it false. For a separate Sarvam Conversations common-extractor pass, add `--sarvam-extractor` (requires `SARVAM_API_KEY` and the same cloud opt-in); STT comparisons still use the frozen local extractor for their primary metrics. The Sarvam extractor model is `sarvam-105b-conversations`.

TTS is exercised with one fixed 48-character read-back phrase per language when a provider is configured. The reported TTS timing is REST response latency, not streaming time-to-first-audio; streaming TTFB requires a separate streaming benchmark. Cost uses 45 seconds of STT plus 48 read-back characters: Sarvam at the published pay-as-you-go rates, other providers as `unknown` where no public rate was verified.
