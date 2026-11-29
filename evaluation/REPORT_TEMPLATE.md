# Speech benchmark results — [date / commit]

## Headline
**No winner without data.** [Provider] caught [X%] of danger signs in this test set ([95% CI]); comparison providers: [Y%], [Z%]. State that these are benchmark observations, not clinical validation.

## Safety gate and scorecard
Gate: a provider is eligible only if the preregistered danger-sign recall threshold is met for every evaluated language and critical negations have no silent false-positive/false-negative failure. Proposed gate: ≥95% danger-sign recall overall and no language below 90%; confirm with clinician/team before running. Any gate failure means “not eligible”, irrespective of weighted total.

| Category | Weight | Score / evidence |
|---|---:|---|
| Safety: danger-sign recall/precision and urgent recall | 40 | [ ] |
| Field exact match (BP sys/dia, Hb, gestation) | 25 | [ ] |
| Latency (p50/p95) | 15 | [ ] |
| Cost per 45s visit + 15s read-back | 10 | [ ] |
| Coverage and successful voice availability | 10 | [ ] |

## Per-language results

| Language | Provider | clips / speakers | WER | CER | BP sys/dia exact | Hb exact | months exact | danger recall / precision | urgent recall / false alarm | STT p50/p95 | TTS first audio p50/p95 | cost/visit | failures |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Hindi | | | | | | | | | | | | | |
| Marathi | | | | | | | | | | | | | |
| Kannada | | | | | | | | | | | | | |
| Tamil | | | | | | | | | | | | | |

Method: same licensed clips and preprocessing per provider; frozen shared extractor; existing deterministic risk rules; NFC and digit normalization; speaker-clustered bootstrap intervals. Include date, provider model/version, service ID, locale, endpoint, rate plan, network and retry/cache policy. Separate public corpora from fictional scripts. List missing keys/providers and excluded clips.

Limitations: small sample, fictional scripted speech, speaker/device/dialect coverage, recording conditions, provider updates, API variability and no real-patient or clinical outcome validation. A score does not certify safe use.
