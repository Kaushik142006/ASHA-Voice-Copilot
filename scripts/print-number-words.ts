// Prints generated number words for native-speaker review: pnpm exec vite-node scripts/print-number-words.ts kn|ta
import { KANNADA_NUMBERS, TAMIL_NUMBERS } from "../src/lib/field/numbers";
const map = process.argv[2] === "ta" ? TAMIL_NUMBERS : KANNADA_NUMBERS;
for (const [word, value] of [...map].sort((a, b) => a[1] - b[1])) console.log(`${value}\t${word}`);
