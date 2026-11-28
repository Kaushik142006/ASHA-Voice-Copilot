/**
 * Spoken-number normaliser for ASHA visits.
 *
 * Turns runs of spoken number words into digits, in English, Hindi and Marathi
 * (Devanagari and romanised), plus the ordinal month words the field flow already used:
 *   "एक सौ बावन"  -> 152      "ek sau tees" -> 130     "एकशे पस्तीस" -> 135
 *   "one forty"   -> 140      "nau point paanch" -> 9.5
 * Speech services usually return digits already; this is the safety net for when they don't.
 * Kannada and Tamil cover 1–199 (generated compounds plus separate words).
 * Word lists need native-speaker review before clinical use (see docs/NUMBER_WORDS_REVIEW.md).
 */

const HINDI_1_99 =
  "एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस " +
  "इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस " +
  "इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ " +
  "इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी " +
  "इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानबे बानबे तिरानबे चौरानबे पचानबे छियानबे सत्तानबे अट्ठानबे निन्यानबे";

const HINDI_ROMAN_1_99 =
  "ek do teen char panch chhah saat aath nau das gyarah barah terah chaudah pandrah solah satrah atharah unnis bees " +
  "ikkis bais teis chaubis pachchis chhabbis sattais atthais untis tees iktis battis taintis chauntis paintis chhattis saintis adtis untalis chalis " +
  "iktalis bayalis taintalis chauvalis paintalis chhiyalis saintalis adtalis unchas pachas ikyavan bavan tirpan chauvan pachpan chhappan sattavan atthavan unsath saath " +
  "iksath basath tirsath chausath painsath chhiyasath sadsath adsath unhattar sattar ikhattar bahattar tihattar chauhattar pachhattar chhihattar sathattar athhattar unasi assi " +
  "ikyasi bayasi tirasi chaurasi pachasi chhiyasi sattasi atthasi navasi nabbe ikyanve banve tiranve chauranve pachanve chhiyanve sattanve atthanve ninyanve";

const MARATHI_1_99 =
  "एक दोन तीन चार पाच सहा सात आठ नऊ दहा अकरा बारा तेरा चौदा पंधरा सोळा सतरा अठरा एकोणीस वीस " +
  "एकवीस बावीस तेवीस चोवीस पंचवीस सव्वीस सत्तावीस अठ्ठावीस एकोणतीस तीस एकतीस बत्तीस तेहेतीस चौतीस पस्तीस छत्तीस सदतीस अडतीस एकोणचाळीस चाळीस " +
  "एक्केचाळीस बेचाळीस त्रेचाळीस चव्वेचाळीस पंचेचाळीस सेहेचाळीस सत्तेचाळीस अठ्ठेचाळीस एकोणपन्नास पन्नास एक्कावन्न बावन्न त्रेपन्न चोपन्न पंचावन्न छप्पन्न सत्तावन्न अठ्ठावन्न एकोणसाठ साठ " +
  "एकसष्ट बासष्ट त्रेसष्ट चौसष्ट पासष्ट सहासष्ट सदुसष्ट अडुसष्ट एकोणसत्तर सत्तर एक्काहत्तर बाहत्तर त्र्याहत्तर चौर्‍याहत्तर पंचाहत्तर शहात्तर सत्याहत्तर अठ्ठ्याहत्तर एकोणऐंशी ऐंशी " +
  "एक्क्याऐंशी ब्याऐंशी त्र्याऐंशी चौर्‍याऐंशी पंच्याऐंशी शहाऐंशी सत्त्याऐंशी अठ्ठ्याऐंशी एकोणनव्वद नव्वद एक्क्याण्णव ब्याण्णव त्र्याण्णव चौर्‍याण्णव पंच्याण्णव शहाण्णव सत्त्याण्णव अठ्ठ्याण्णव नव्व्याण्णव";

const ENGLISH_UNITS =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const ENGLISH_TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fourty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

/** Romanised spellings vary ("pachasi", "pachaasi", "pachchasi"); compare a reduced form. */
export function romanKey(word: string): string {
  return word
    .toLowerCase()
    .replace(/aa/g, "a")
    .replace(/ee|ii/g, "i")
    .replace(/oo|uu/g, "u")
    .replace(/w/g, "v")
    .replace(/([a-z])\1+/g, "$1");
}

type Token =
  | { kind: "num"; value: number }
  | { kind: "hundred" }
  | { kind: "point" }
  | { kind: "and" };

const LEXICON = new Map<string, Token>();
// NFC keeps "ड़" written as one code point (U+095C) or as ड + nukta equal.
const add = (word: string, token: Token) => {
  const key = word.normalize("NFC");
  if (!LEXICON.has(key)) LEXICON.set(key, token);
};
HINDI_1_99.split(" ").forEach((w, i) => {
  add(w, { kind: "num", value: i + 1 });
  // The 90s are written with either ब or व: चौरानबे / चौरानवे, पचानबे / पचानवे / पंचानवे.
  if (w.endsWith("नबे")) {
    add(w.replace(/नबे$/, "नवे"), { kind: "num", value: i + 1 });
    add(w.replace(/नबे$/, "नवें"), { kind: "num", value: i + 1 });
  }
});
MARATHI_1_99.split(" ").forEach((w, i) =>
  add(w, { kind: "num", value: i + 1 }),
);
HINDI_ROMAN_1_99.split(" ").forEach((w, i) =>
  add(romanKey(w), { kind: "num", value: i + 1 }),
);
ENGLISH_UNITS.forEach((w, i) => add(w, { kind: "num", value: i }));
Object.entries(ENGLISH_TENS).forEach(([w, v]) =>
  add(w, { kind: "num", value: v }),
);
// Spelling variants speech services produce.
for (const [w, v] of Object.entries({
  पांच: 5,
  छः: 6,
  छे: 6,
  अठ्ठाईस: 28,
  अड़तीस: 38,
  अडतीस: 38,
  अड़तालीस: 48,
  अट्ठासी: 88,
  अठासी: 88,
  नब्बे: 90,
  पंचानबे: 95,
  पंचानवे: 95,
  बानवे: 92,
  इक्यानवे: 91,
  चौसठ: 64,
  बावन्न: 52,
  पंचावन: 55,
  नउ: 9,
  शंभर: 100,
  ಒಂದು: 1,
  ಎರಡು: 2,
  ಮೂರು: 3,
  ನಾಲ್ಕು: 4,
  ಐದು: 5,
  ಆರು: 6,
  ಏಳು: 7,
  ಎಂಟು: 8,
  ಒಂಬತ್ತು: 9,
  ಹತ್ತು: 10,
  ஒன்று: 1,
  இரண்டு: 2,
  மூன்று: 3,
  நான்கு: 4,
  ஐந்து: 5,
  ஆறு: 6,
  ஏழு: 7,
  எட்டு: 8,
  ஒன்பது: 9,
  பத்து: 10,
}))
  add(w, { kind: "num", value: v });
// Kannada and Tamil 1–199. Compound words are generated from base words with the
// regular joining rule (tens stem + unit, vowel-initial units take the vowel sign).
// Separate words ("ಇಪ್ಪತ್ತು ಮೂರು", "நூறு ஐம்பது") are composed by compose() instead.
const KN_VOWEL_SIGN: Record<string, string> = {
  ಅ: "",
  ಆ: "ಾ",
  ಇ: "ಿ",
  ಈ: "ೀ",
  ಉ: "ು",
  ಎ: "ೆ",
  ಏ: "ೇ",
  ಐ: "ೈ",
  ಒ: "ೊ",
  ಓ: "ೋ",
};
const TA_VOWEL_SIGN: Record<string, string> = {
  அ: "",
  ஆ: "ா",
  இ: "ி",
  ஈ: "ீ",
  உ: "ு",
  எ: "ெ",
  ஏ: "ே",
  ஐ: "ை",
  ஒ: "ொ",
  ஓ: "ோ",
};
const KN = {
  units: [
    "ಒಂದು",
    "ಎರಡು",
    "ಮೂರು",
    "ನಾಲ್ಕು",
    "ಐದು",
    "ಆರು",
    "ಏಳು",
    "ಎಂಟು",
    "ಒಂಬತ್ತು",
  ],
  teens: [
    "ಹತ್ತು",
    "ಹನ್ನೊಂದು",
    "ಹನ್ನೆರಡು",
    "ಹದಿಮೂರು",
    "ಹದಿನಾಲ್ಕು",
    "ಹದಿನೈದು",
    "ಹದಿನಾರು",
    "ಹದಿನೇಳು",
    "ಹದಿನೆಂಟು",
    "ಹತ್ತೊಂಬತ್ತು",
  ],
  tens: [
    "ಇಪ್ಪತ್ತು",
    "ಮೂವತ್ತು",
    "ನಲವತ್ತು",
    "ಐವತ್ತು",
    "ಅರವತ್ತು",
    "ಎಪ್ಪತ್ತು",
    "ಎಂಬತ್ತು",
    "ತೊಂಬತ್ತು",
  ],
  signs: KN_VOWEL_SIGN,
  // "ಇಪ್ಪತ್ತು" -> vowel stem "ಇಪ್ಪತ್ತ", consonant stem "ಇಪ್ಪತ್"
  stems: (w: string) => [w.slice(0, -1), w.slice(0, -2)] as const,
  hundred: { word: "ನೂರು", vowelStem: "ನೂರ", consonantStem: "ನೂರ" },
};
const TA = {
  units: [
    "ஒன்று",
    "இரண்டு",
    "மூன்று",
    "நான்கு",
    "ஐந்து",
    "ஆறு",
    "ஏழு",
    "எட்டு",
    "ஒன்பது",
  ],
  teens: [
    "பத்து",
    "பதினொன்று",
    "பன்னிரண்டு",
    "பதிமூன்று",
    "பதினான்கு",
    "பதினைந்து",
    "பதினாறு",
    "பதினேழு",
    "பதினெட்டு",
    "பத்தொன்பது",
  ],
  tens: [
    "இருபது",
    "முப்பது",
    "நாற்பது",
    "ஐம்பது",
    "அறுபது",
    "எழுபது",
    "எண்பது",
    "தொண்ணூறு",
  ],
  signs: TA_VOWEL_SIGN,
  // "இருபது" -> vowel stem "இருபத்த", consonant stem "இருபத்து"
  stems: (w: string) => {
    const c = w.at(-2)!;
    const v = `${w.slice(0, -2)}${c}்${c}`;
    return [v, `${v}ு`] as const;
  },
  hundred: { word: "நூறு", vowelStem: "நூற்ற", consonantStem: "நூற்று" },
};
function joinWord(
  vowelStem: string,
  consonantStem: string,
  next: string,
  signs: Record<string, string>,
) {
  const sign = signs[next[0]];
  return sign === undefined
    ? consonantStem + next
    : vowelStem + sign + next.slice(1);
}
export function dravidianNumberWords(
  lang: typeof KN | typeof TA,
): Map<string, number> {
  const words = new Map<string, number>();
  lang.units.forEach((w, i) => words.set(w, i + 1));
  lang.teens.forEach((w, i) => words.set(w, i + 10));
  lang.tens.forEach((w, i) => {
    const tens = (i + 2) * 10;
    words.set(w, tens);
    const [vowelStem, consonantStem] = lang.stems(w);
    lang.units.forEach((u, j) =>
      words.set(
        joinWord(vowelStem, consonantStem, u, lang.signs),
        tens + j + 1,
      ),
    );
  });
  const under100 = [...words];
  words.set(lang.hundred.word, 100);
  for (const [w, v] of under100)
    words.set(
      joinWord(
        lang.hundred.vowelStem,
        lang.hundred.consonantStem,
        w,
        lang.signs,
      ),
      100 + v,
    );
  return words;
}
export const KANNADA_NUMBERS = dravidianNumberWords(KN);
export const TAMIL_NUMBERS = dravidianNumberWords(TA);
for (const map of [KANNADA_NUMBERS, TAMIL_NUMBERS])
  for (const [w, v] of map) if (v !== 100) add(w, { kind: "num", value: v });
// Ordinal month words used by the guided flow ("सातवा महिना").
for (const [w, v] of Object.entries({
  पहला: 1,
  दूसरा: 2,
  तीसरा: 3,
  चौथा: 4,
  पांचवां: 5,
  पाँचवाँ: 5,
  छठा: 6,
  सातवां: 7,
  सातवाँ: 7,
  आठवां: 8,
  आठवाँ: 8,
  नौवां: 9,
  नौवाँ: 9,
  पहिला: 1,
  दुसरा: 2,
  तिसरा: 3,
  पाचवा: 5,
  सहावा: 6,
  सातवा: 7,
  आठवा: 8,
  नववा: 9,
  ಐದನೇ: 5,
  ಆರನೇ: 6,
  ಏಳನೇ: 7,
  ಎಂಟನೇ: 8,
  ಒಂಬತ್ತನೇ: 9,
  ஐந்தாவது: 5,
  ஆறாவது: 6,
  ஏழாவது: 7,
  எட்டாவது: 8,
  ஒன்பதாவது: 9,
}))
  add(w, { kind: "num", value: v });
for (const w of ["सौ", "sau", "so", "hundred", "ನೂರು", "ನೂರ", "நூறு", "நூற்று"])
  add(w, { kind: "hundred" });
// Marathi hundreds are single words: एकशे = 100, दोनशे = 200.
add("एकशे", { kind: "num", value: 100 });
add("दोनशे", { kind: "num", value: 200 });
// "one hundred AND forty"; only joins number words, never stands alone.
add("and", { kind: "and" });
for (const w of [
  "point",
  "decimal",
  "पॉइंट",
  "पॉईंट",
  "प्वाइंट",
  "दशमलव",
  "दशांश",
  "ಪಾಯಿಂಟ್",
  "புள்ளி",
])
  add(w, { kind: "point" });

/** Romanised words that are also common English/Hindi words; only convert them next to another number word. */
const AMBIGUOUS = new Set([
  "do",
  "so",
  "char",
  "das",
  "ek",
  "teen",
  "one",
  "saath",
]);

function lookup(raw: string): Token | null {
  const w = raw.toLowerCase().normalize("NFC");
  return LEXICON.get(w) ?? LEXICON.get(romanKey(w)) ?? null;
}

const DIGITS = /[०-९೦-೯௦-௯]/g;
function asciiDigits(text: string): string {
  return text.replace(DIGITS, (char) => {
    const c = char.charCodeAt(0);
    return String(
      c >= 0x0ce6 ? c - 0x0ce6 : c >= 0x0be6 ? c - 0x0be6 : c - 0x0966,
    );
  });
}

/** Compose one run of number tokens into numbers (a run may hold more than one number). */
function compose(tokens: { token: Token; word: string }[]): number[] {
  const out: number[] = [];
  let current: number | null = null;
  let decimal: string | null = null;
  const flush = () => {
    if (current !== null)
      out.push(decimal ? Number(`${current}.${decimal}`) : current);
    current = null;
    decimal = null;
  };
  for (let i = 0; i < tokens.length; i++) {
    const { token } = tokens[i];
    if (token.kind === "and") continue;
    if (token.kind === "point") {
      if (current !== null && decimal === null) decimal = "";
      continue;
    }
    if (token.kind === "hundred") {
      current = (current ?? 1) * 100;
      continue;
    }
    const v = token.value;
    if (decimal !== null) {
      decimal += String(v);
      continue;
    }
    if (current === null) current = v;
    else if (current >= 100 && current % 100 === 0 && v < 100) current += v;
    // Colloquial BP: "one forty" = 140, "ek chalis" = 140
    else if ((current === 1 || current === 2) && v >= 10 && v < 100)
      current = current * 100 + v;
    else if (
      current % 10 === 0 &&
      current >= 20 &&
      current < 100 &&
      v > 0 &&
      v < 10
    )
      current += v; // "forty five"
    else {
      flush();
      current = v;
    }
  }
  flush();
  return out;
}

/** Replace spoken numbers with digits; also converts Devanagari/Kannada/Tamil digits. */
export function wordsToDigits(text: string): string {
  const parts = asciiDigits(text).split(
    /(\s+|[,;:!?।|()"“”/]+|(?<!\d)\.(?!\d))/u,
  );
  const result: string[] = [];
  let run: { token: Token; word: string }[] = [];
  let pendingSpace = "";
  const closeRun = () => {
    if (!run.length) return;
    const onlyAmbiguous = run.every((r) => AMBIGUOUS.has(r.word.toLowerCase()));
    if (onlyAmbiguous || run.every((r) => r.token.kind !== "num")) {
      result.push(run.map((r) => r.word).join(" "));
    } else {
      result.push(compose(run).join(" "));
    }
    run = [];
  };
  for (const part of parts) {
    if (part === undefined || part === "") continue;
    if (/^\s+$/u.test(part)) {
      if (run.length) pendingSpace = part;
      else result.push(part);
      continue;
    }
    const token = /^[\p{L}\p{M}]+$/u.test(part) ? lookup(part) : null;
    if (token) {
      run.push({ token, word: part });
      pendingSpace = "";
      continue;
    }
    closeRun();
    if (pendingSpace) {
      result.push(pendingSpace);
      pendingSpace = "";
    }
    result.push(part);
  }
  closeRun();
  return result.join("");
}

/** All numbers in a text after word conversion. */
export function numbersIn(text: string): number[] {
  return [...wordsToDigits(text).matchAll(/\d+(?:\.\d+)?/g)].map((m) =>
    Number(m[0]),
  );
}
