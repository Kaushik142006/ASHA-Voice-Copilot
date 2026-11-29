# Improvement backlog ranked by expected impact on danger-sign recall

| Rank | Concrete app change | Expected impact | Proof metric |
|---:|---|---|---|
| 1 | Add clinician-reviewed Prisma key terms for local danger-sign phrases, common variants and approved village/patient names; keep names out of shared benchmark logs. | Fewer omissions for rare medical words and names; likely high impact, must measure. | Per-sign recall and WER on held-out speaker clips; compare with/without terms. |
| 2 | Normalize native-script digits, number words, decimals, BP separators and correction phrases before field extraction; preserve original transcript for audit. | Reduces numeric misses and self-correction errors. | Exact BP/Hb/month accuracy and dangerous numeric miss count. |
| 3 | Require explicit spoken read-back/confirmation for urgent-range numbers and ask only the unclear field again. | Catches ASR numeric errors before save/escalation. | Urgent-flag recall after confirmation, correction success, extra turn rate and false alarms. |
| 4 | Add per-language confidence/uncertainty handling; re-ask low-confidence danger-sign phrases rather than accepting absence. | Reduces silent symptom omissions. | Danger-sign recall, re-ask resolution and abandonment rate. |
| 5 | Improve Sarvam extraction prompt with frozen schema, negation, temporal scope, self-correction and “other complaints”; do not let it set risk. | Better transcript-to-field mapping. | Field exact match and negation confusion matrix using fixed transcripts. |
| 6 | Add per-language fallback provider routing only after a safety gate; record provider, version and consented audio-processing route. | Could recover provider failures or language-specific misses; adds latency and privacy/cost burden. | Recall uplift vs additional p95 latency, failure and cost. |
| 7 | Add offline capture/review and local number/symptom parser improvements for unreliable connectivity. | Avoids missing records when cloud ASR is unavailable; local ASR quality may be lower. | Offline completion rate, queued delay and danger recall on offline set. |
