# Benchmark slides

## Slide 1 — Synthetic speech is not ready for safety decisions

- All evaluated pairings failed the preregistered safety gate; observed danger-sign recall ranged from 20.8% to 75.0% on full Timbre coverage.
- Saaras had lower WER than Prisma on the same Timbre clips in all four languages; this is synthetic TTS evidence and does not establish field superiority.
- Read-back, negation handling and clinician-reviewed rule checks remain essential before any real deployment.

Chart: [Danger-sign recall](danger_sign_recall.png)

## Slide 2 — Coverage and cost remain incomplete

- Timbre produced 160 clips; Bulbul produced 32 Hindi clips before repeated HTTP 402 failures stopped the run.
- Saaras + Bulbul's known cost averaged ₹0.52 per visit for available Hindi clips; Gnani prices remain unknown.
- Next: collect consented ASHA speech in all four languages, evaluate by speaker, then add pinned Bhashini services.

Chart: [WER by language and provider](wer_by_language.png)
