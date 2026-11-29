# Speech benchmark — synthetic comparison

**Synthetic TTS audio, not real field speech.** Run: `2026-11-29T09-17-21-586Z` • scripted fictional visits only.

## Method
160 fictional scripts (40 each in Hindi, Marathi, Kannada and Tamil) were synthesized with Gnani Timbre and Sarvam Bulbul. Each successful clip was transcribed by Prisma and Saaras; the same deterministic extractor and the app's risk rules were applied to every transcript. Comparisons pair recognizers on identical source clips. Bootstrap intervals use 10,000 resamples of fictional script IDs with seed 20261129; these are not speaker-level intervals because the audio is TTS. WER/CER are NFC and native-digit normalized. Costs assume 45 seconds of STT plus the measured read-back text length.

## Results by language and pairing
WER and CER are lower-is-better; danger and urgent recall are higher-is-better. Field exact is the mean of systolic, diastolic, Hb and gestation exact matches. `p50/p95` are completed STT request latency. Cost is per visit; unknown means a public rate was unavailable.

| Language | STT / source TTS | n | WER [95% CI] | CER | Field exact [95% CI] | Danger recall [95% CI] / precision | Urgent recall [95% CI] / false alarm | STT p50 [95% CI] / p95 [95% CI] | Failure | Cost |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Hindi | gnani-prisma-v3 (Timbre audio) | 40 | 0.71 [0.63–0.78] | 0.70 | 0.58 [0.46–0.70] | 0.33 [0.15–0.52] / 1.00 | 0.21 [0.05–0.38] / 0.00 | 610[584–677]/1007[777–1919] ms | 0.0% | unknown |
| Hindi | sarvam-saaras-v4 (Timbre audio) | 40 | 0.38 [0.30–0.45] | 0.29 | 0.66 [0.53–0.78] | 0.62 [0.42–0.82] / 1.00 | 0.50 [0.30–0.71] / 0.12 | 463[425–521]/1463[614–1836] ms | 0.0% | unknown |
| Hindi | gnani-prisma-v3 (Bulbul audio) | 32 | 0.69 [0.62–0.76] | 0.66 | 0.74 [0.60–0.87] | 0.33 [0.15–0.53] / 1.00 | 0.21 [0.05–0.38] / 0.00 | 514[499–554]/757[608–803] ms | 0.0% | unknown |
| Hindi | sarvam-saaras-v4 (Bulbul audio) | 31 | 0.43 [0.34–0.51] | 0.36 | 0.75 [0.61–0.87] | 0.62 [0.42–0.82] / 1.00 | 0.50 [0.30–0.71] / 0.00 | 383[356–412]/1187[465–1357] ms | 3.1% | ₹0.52 |
| Marathi | gnani-prisma-v3 (Timbre audio) | 40 | 0.62 [0.53–0.69] | 0.52 | 0.62 [0.49–0.75] | 0.21 [0.05–0.38] / 0.71 | 0.17 [0.04–0.33] / 0.25 | 617[611–711]/779[751–2381] ms | 0.0% | unknown |
| Marathi | sarvam-saaras-v4 (Timbre audio) | 40 | 0.41 [0.34–0.47] | 0.32 | 0.64 [0.51–0.76] | 0.75 [0.57–0.92] / 1.00 | 0.50 [0.30–0.71] / 0.00 | 449[414–513]/909[577–1392] ms | 0.0% | unknown |
| Kannada | gnani-prisma-v3 (Timbre audio) | 40 | 0.42 [0.35–0.48] | 0.31 | 0.53 [0.42–0.62] | 0.75 [0.57–0.92] / 1.00 | 0.50 [0.30–0.71] / 0.38 | 621[585–657]/859[745–1558] ms | 0.0% | unknown |
| Kannada | sarvam-saaras-v4 (Timbre audio) | 40 | 0.41 [0.33–0.49] | 0.36 | 0.61 [0.50–0.71] | 0.71 [0.52–0.89] / 1.00 | 0.50 [0.30–0.71] / 0.38 | 446[407–496]/786[624–1227] ms | 0.0% | unknown |
| Tamil | gnani-prisma-v3 (Timbre audio) | 40 | 0.59 [0.55–0.64] | 0.51 | 0.54 [0.44–0.65] | 0.62 [0.43–0.82] / 1.00 | 0.42 [0.22–0.62] / 0.38 | 556[539–581]/682[606–2442] ms | 0.0% | unknown |
| Tamil | sarvam-saaras-v4 (Timbre audio) | 40 | 0.45 [0.36–0.53] | 0.37 | 0.58 [0.49–0.67] | 0.75 [0.57–0.92] / 1.00 | 0.50 [0.30–0.71] / 0.38 | 415[399–478]/672[555–1592] ms | 0.0% | unknown |

## Safety gate
**Failed for every evaluated provider/source pairing.** Danger-sign recall was below the benchmark's 95% overall threshold and no-language-below-90% requirement; critical negations were also missed. These synthetic results do not support clinical use or a provider winner.

## Paired WER comparison
Difference is Prisma WER minus Saaras WER on the same audio; a positive interval favors Saaras on this synthetic set. A confidence interval excluding zero is a synthetic benchmark difference only, not evidence of real-field superiority.

| Source TTS | Language | n paired | Mean WER difference | 95% CI |
|---|---|---:|---:|---:|
| Timbre | Hindi | 40 | 0.326 | 0.300–0.352 |
| Timbre | Marathi | 40 | 0.209 | 0.173–0.241 |
| Timbre | Kannada | 40 | 0.002 | -0.022–0.029 |
| Timbre | Tamil | 40 | 0.148 | 0.101–0.197 |
| Bulbul | Hindi | 31 | 0.271 | 0.237–0.309 |
| Bulbul | Marathi | 0 | n/a | n/a–n/a |
| Bulbul | Kannada | 0 | n/a | n/a–n/a |
| Bulbul | Tamil | 0 | n/a | n/a–n/a |

## Key findings
- Timbre supplied 160 successful clips and 0 failures; Bulbul supplied 32 successful Hindi clips before three HTTP 402 failures triggered the stop rule. No Bulbul clips were generated for the other languages.
- On Timbre audio, Saaras had a lower WER point estimate in all four languages. Paired intervals exclude zero for Hindi, Marathi and Tamil; Kannada is comparable because its interval spans zero. Field and safety metrics remain mixed and fail the safety gate. Do not call one STT provider the overall winner.
- Known cost is available only for Saaras plus Bulbul: mean ₹0.52 per visit in the available Hindi results using the stated 45-second STT/read-back assumptions. Gnani pricing is unknown, so other totals remain unknown.

## TTS latency and limits
- Timbre: 160 successful; full-result p50/p95 2411/3263 ms; first-audio-byte p50/p95 2206/3064 ms.
- Bulbul: 32 successful and 3 HTTP 402 failures before stopping; full-result p50/p95 2295/2744 ms; first-audio-byte p50/p95 2282/2560 ms.
- TTS-generated speech does not model ASHA accents, natural disfluency, courtyard noise, microphones, dialect diversity or human number production. This benchmark tests the API pipeline on scripted synthesized content, not ASR performance in the field.
- Continue with consented real ASHA recordings, speaker-clustered evaluation, clinician-reviewed safety labels and Bhashini once language services are pinned and credentials are available. Keep Gnani Prisma as production until a clinically governed evaluation supports a change.

## Charts
![WER by language](wer_by_language.png)
![Field exact match](field_accuracy_by_provider.png)
![Danger sign recall](danger_sign_recall.png)
![Latency](latency_p50_p95.png)
![Cost](cost_per_visit.png)
