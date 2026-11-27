# Known Limitations & Clinical Deployment Roadmap

This document outlines the technical boundaries, clinical safeguards, and pilot requirements for transitioning **ASHA Voice Copilot** from a competitive demonstrator to large-scale district deployments.

---

## 1. Regional Dialect & Phonetic Variations

### Current State
- Acoustic models currently cover standard colloquial variants of **Hindi, Marathi, Kannada, Tamil, and English**.
- Voice query and correction modules employ fuzzy matching using normalized Levenshtein distance, English Soundex, and Devanagari transliteration mapping.

### Limitations
- **Sub-regional Dialects**: Variants such as *Ahirani* (Khandesh), *Varhadi* (Vidarbha), *Dangi* (Gujarat-Maharashtra border), or *Bhojpuri/Maithili* (Bihar/Eastern UP) feature non-standard phonetic elisions and regional terms for clinical symptoms (e.g., regional synonyms for dizziness or contractions).
- **Code-Switching (Hinglish / Maranglish)**: Rural workers frequently blend English numbers with regional grammar (*"BP ek sau tis over assi"*). While Wispr Flow and Sarvam handle numeric code-switching well, edge cases with noisy audio require manual review.

### Roadmap Mitigation
- Fine-tuning acoustic models with region-specific audio datasets collected with State Health Societies.
- Expanding phonetic mapping dictionaries to encompass district-level slang and localized symptom idioms.

---

## 2. Clinical Pilot & Regulatory Requirements

### Current Boundaries
- **Strictly Non-Diagnostic**: In compliance with national health protocols, the system computes risk indicators based solely on **deterministic threshold tables** aligned with MoHFW guidelines. It **never diagnoses diseases**.
- All user-facing screens state: *"Flags only. Does not diagnose."*

### Pre-Deployment Clinical Prerequisites
1. **ICMR / Institutional Ethics Committee (IEC) Clearance**: Required before conducting live trials involving pregnant beneficiaries in primary health centers.
2. **Medical Officer Oversight**: The deterministic risk thresholds must be reviewed and signed off by the District Health Officer (DHO) and Primary Health Centre Medical Officer.
3. **Double-Entry Validation Phase**: During the initial 90-day pilot, ASHAs must maintain their standard physical maternal register (RCH Register) in parallel with voice logging to measure transcription sensitivity and concordance.

---

## 3. Hardware & Network Realities

### Device Compatibility
- Designed for sub-$100 Android smartphones (2GB RAM, Android 9+) commonly issued to ASHA workers under government schemes.
- **Audio Capture**: Certain ultra-budget handsets feature hardware noise gates that clip initial speech syllables. The UI includes an audio ripple indicator requiring a 0.5-second warm-up pause before speaking.
- **Storage**: Offline storage is managed using IndexedDB via Dexie with strict byte-budget quotas for stored audio clips. Audio blobs are held locally only until verified upload to preserve device flash memory.

---

## 4. Test & Verification Coverage

- **Deterministic Rule Engine**: 27 unit tests (`src/lib/risk/engine.test.ts`) covering all clinical edge cases and threshold boundaries.
- **Voice Testbench (`/dev/lab`)**: 40 curated test cases across 4 languages validating speech-to-text accuracy and entity extraction.
- **Continuous Integration**: Strict TypeScript type-checking and automated build verification.
