# Spoken number words: native-speaker review

The voice flow turns spoken number words into digits (`src/lib/field/numbers.ts`).
Speech services usually return digits already; these lists are the safety net.
**None of these lists has been reviewed by a native speaker yet.** Until they are, treat the read-back
step (the ASHA confirms every number) as the safeguard.

| Language | Coverage | How it was built | Reviewed by | Date | Notes |
|---|---|---|---|---|---|
| Hindi (Devanagari + romanised) | 1–99, सौ hundreds, decimals | Hand-written list | — pending — | | |
| Marathi | 1–99, शे hundreds, decimals | Hand-written list | — pending — | | |
| Kannada | 1–199 | Base words + regular joining rule (e.g. ಇಪ್ಪತ್ತ + ೊಂದು → ಇಪ್ಪತ್ತೊಂದು; ನೂರ + ೈವತ್ತು → ನೂರೈವತ್ತು) | — pending — | | |
| Tamil | 1–199 | Base words + regular joining rule (e.g. இருபத்த + ொன்று → இருபத்தொன்று; நூற்ற + ைம்பது → நூற்றைம்பது) | — pending — | | |

## How to review

1. Generate the full list:
   ```bash
   pnpm exec vite-node scripts/print-number-words.ts kn
   ```
   (use `ta` for Tamil).
2. Mark any word that is wrong or that people don't say, and add the common spoken variants.
3. Fill in the table above with your name, the date and the changes. Don't mark a row reviewed unless a native speaker checked it.

Known points to check: Tamil numbers 101–199 that start with a consonant (e.g. 199) are generated
without sandhi doubling (`நூற்றுதொண்ணூற்றொன்பது`); colloquial forms may differ.

## Spoken read-back wording (added 2026-11-28)

The read-back the app speaks is now a natural sentence per language (`src/lib/field/speech.ts`),
for example (hi) "सुनीता। गर्भ के 8 महीने। बीपी 145 बटा 95। हीमोग्लोबिन 9.8। क्या यह सही है?".
Sarvam Bulbul read Kannada "120/80" as "100 by 80", so Kannada numbers are spelled out as words
before speaking (e.g. 120 → "ನೂರ ಇಪ್ಪತ್ತು"). Checked by a speech → text round trip in all five
languages; a native speaker should still review the wording of each sentence.
