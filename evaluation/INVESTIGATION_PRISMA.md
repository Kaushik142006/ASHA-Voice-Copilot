# Prisma failure investigation

**Run investigated:** `2026-11-29T07-50-36-697Z`
**Label:** synthetic TTS audio, not real field speech

## Root cause

The saved `synthetic-hi-01.wav` was a Timbre v3 response: mono, 16-bit PCM at 24 kHz, about 9.2 seconds. Its RIFF and `data` chunk lengths were both `0xffffffff`, a streaming-style WAV header. The previous benchmark passed those bytes directly to the app's Prisma adapter. The adapter requires a standard mono 16 kHz PCM WAV with an accurate `data` length, so it rejected the bytes locally before making an HTTP request. The old CSV collapsed that exception to `provider request failed`; there was no sanitized Prisma HTTP response in that run.

Replaying the exact saved clip through the adapter exposed the exact validation error: `Prisma expects the app’s mono 16 kHz WAV`.

## Format and request contract

Gnani's REST documentation accepts WAV, MP3, OGG, FLAC, AAC and M4A clips up to 30 seconds. It documents the `audio_file` multipart field, `prisma-v3.0` model, required `language_code` and optional `format` and `keyterms`; the v3 endpoint accepts comma-separated language hints such as `hi-IN,en-IN`. Gnani describes 8 kHz telephony and 16 kHz app/VoIP audio. The failed 9.2-second clip was within the duration limit, but its sample rate and WAV header did not match the app adapter's stricter mono 16 kHz validation. See [Gnani REST transcription docs](https://docs.gnani.ai/api/STT/speech-to-text) and [Prisma v3 product details](https://www.gnani.ai/resources/prisma-v3).

Once normalized, the app adapter sends `audio_file=visit.wav`, `model=prisma-v3.0`, `language_code=hi-IN,en-IN`, `format=transcribe`, and the existing clinical key terms. The request fields were correct; the synthetic audio bytes were not.

## Browser path and retest

The normal browser recording path decodes the MediaRecorder output and passes its channels and source sample rate through the app's `pcmWav` helper. That helper downmixes and resamples to standard mono 16 kHz PCM WAV before posting `audio`, `language`, and `provider` to `/api/stt`.

I replayed the original saved Timbre clip through that same route after normalization, with the configured Prisma key. The route returned HTTP 200 and an 84-character transcript. This confirms the key and normal app route work with Prisma-compatible audio; the transcript was not used as a quality claim.

## Fix

The harness now normalizes synthetic and recorded WAV inputs to standard mono 16 kHz PCM before STT. It uses ffmpeg when available and a WAV/PCM fallback otherwise; the fallback repairs streaming sentinel lengths and uses the app's `pcmWav` resampler. The harness also retains a narrow, sanitized Prisma validation/status error and saves sanitized provider bodies only in benchmark result folders. App STT responses and user-facing behavior remain unchanged.

## Retest after the fix

The full synthetic matrix completed 160 Timbre-to-Prisma clips across all four languages with no Prisma failures, confirming that normalized TTS audio passes the adapter and reaches the provider. I also retried the exact saved Hindi clip through the benchmark after normalization. It passed local audio validation but this environment returned `network failure (fetch failed)` before a provider response, so this isolated replay cannot supply a new transcript result. The earlier same-key app-route check returned HTTP 200 for the normalized original clip. No additional provider retries were made after the environment network failure.
