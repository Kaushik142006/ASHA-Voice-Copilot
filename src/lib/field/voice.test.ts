import { describe, it, expect } from "vitest";
import {
  extractReadings,
  confirmationReply,
  mergeTranscript,
  reconcileServerFields,
  answerForField,
  assignUnlabelled,
  addComplaints,
  dangerSignFor,
  isNoneReply,
  questionHint,
} from "./voice";
import { wordsToDigits } from "./numbers";
import { spokenCorrection } from "./corrections";
import { scenarios } from "./demo";
import { emptyInput } from "./types";
import { evaluateVisit, toStructured } from "./risk";
import { ExtractedFieldsSchema } from "@/lib/llm/schema";

describe("visit extraction and existing risk adapter", () => {
  it.each(scenarios)(
    "extracts $id from its displayed transcript",
    (scenario) => {
      const { patch, unclear } = extractReadings(scenario.text);
      expect(unclear).toEqual([]);
      for (const field of ["gestation", "systolic", "diastolic", "hb"] as const)
        expect(patch[field]).toBe(scenario.input[field]);
      expect(patch.symptoms ?? {}).toEqual(scenario.input.symptoms);
      const actual = evaluateVisit({
        ...emptyInput(scenario.patient),
        ...patch,
      });
      expect(actual.level).toBe(
        { marathi: "amber", hindi: "none", kannada: "red", tamil: "amber" }[
          scenario.id
        ],
      );
    },
  );
  it("accepts native digits and explicitly supported spoken number words", () => {
    expect(
      extractReadings(
        "सातवा महिना, BP एकशे पस्तीस बाय अठ्ठ्याऐंशी, हिमोग्लोबिन आठ पॉइंट दोन",
      ).patch,
    ).toMatchObject({ gestation: 7, systolic: 135, diastolic: 88, hb: 8.2 });
    expect(extractReadings("BP ೧೫೦/೯೬, Hb ೧೧.೨").patch).toMatchObject({
      systolic: 150,
      diastolic: 96,
      hb: 11.2,
    });
  });
  it("does not silently choose between conflicting values", () => {
    const result = extractReadings("BP 135 by 88, BP 125 by 88");
    expect(result.unclear).toEqual(["systolic"]);
    expect(result.patch.systolic).toBeUndefined();
    expect(result.patch.diastolic).toBe(88);
  });
  it("preserves negation through the request schema", () => {
    const input = {
      ...emptyInput(),
      gestation: 5,
      systolic: 150,
      diastolic: 96,
      hb: 11.2,
      ...extractReadings("ரத்தப்போக்கு இல்லை").patch,
    };
    expect(
      ExtractedFieldsSchema.parse(toStructured(input)).negative_symptoms,
    ).toEqual(["bleeding"]);
    expect(evaluateVisit(input)).toMatchObject({
      level: "amber",
      incomplete: false,
    });
  });
  it("does not infer a target field for a bare correction", () => {
    expect(extractReadings("85").patch).toEqual({});
  });
  it("does not assign missing measurements a reassuring assessment", () => {
    expect(evaluateVisit(emptyInput())).toMatchObject({
      incomplete: true,
      missing: ["gestation", "systolic", "diastolic", "hb"],
    });
  });
  it("retains an urgent warning with missing or implausible other values", () => {
    expect(
      evaluateVisit({ ...emptyInput(), systolic: 180, hb: 0 }),
    ).toMatchObject({ level: "red", incomplete: true, invalid: ["hb"] });
  });
  it("keeps contradictory symptom statements uncertain", () => {
    expect(
      extractReadings("no bleeding, bleeding").patch.symptoms?.bleeding,
    ).toBe("uncertain");
  });
  it.each(["yes", "हो", "हाँ", "ಹೌದು", "ஆமாம்"])(
    "accepts explicit %s confirmation",
    (reply) => expect(confirmationReply(reply)).toBe("yes"),
  );
  it.each(["yes but BP 125 by 88", "not correct", "no, yes", ""])(
    "never saves for ambiguous reply %s",
    (reply) => expect(confirmationReply(reply)).toBe("unclear"),
  );
});

describe("guided field replies", () => {
  it("only assigns a bare number when the app has just asked for a specific field", async () => {
    const { mergeTranscript } = await import("./voice");
    const current = { ...emptyInput(), systolic: 135, diastolic: 88 };
    expect(mergeTranscript(current, "8.2", "hb")).toMatchObject({
      systolic: 135,
      diastolic: 88,
      hb: 8.2,
    });
    expect(mergeTranscript(current, "8.2").hb).toBeNull();
  });
  it("keeps an unresolved conflict when an unrelated field is provided", async () => {
    const { mergeTranscript } = await import("./voice");
    const current = {
      ...emptyInput(),
      systolic: 135,
      unclear: ["systolic" as const],
    };
    expect(mergeTranscript(current, "Hb 8.2").unclear).toEqual(["systolic"]);
    expect(mergeTranscript(current, "125", "systolic").unclear).toEqual([]);
  });
});

describe("unverified readings", () => {
  it("marks reversed BP values incomplete without suppressing an elevated-reading flag", () => {
    expect(
      evaluateVisit({
        ...emptyInput(),
        gestation: 7,
        systolic: 90,
        diastolic: 100,
        hb: 11.2,
      }),
    ).toMatchObject({
      level: "amber",
      incomplete: true,
      invalid: ["systolic", "diastolic"],
    });
  });
  it("does not describe implausibly high haemoglobin as a completed assessment", () => {
    expect(
      evaluateVisit({
        ...emptyInput(),
        gestation: 7,
        systolic: 120,
        diastolic: 80,
        hb: 19,
      }),
    ).toMatchObject({ incomplete: true, invalid: ["hb"] });
  });
});

describe("symptom negation is clause-aware", () => {
  it.each([
    ["रक्तस्राव नहीं रुक रहा", "uncertain"],
    ["bleeding nahi ruk raha", "uncertain"],
    ["bleeding nahi hai", "absent"],
    ["koi bleeding nahi", "absent"],
    ["bleeding नहीं है, BP 130 बाय 85", "absent"],
    ["no bleeding", "absent"],
    ["ரத்தப்போக்கு இல்லை", "absent"],
    ["bleeding not stopping", "present"],
    ["no pain but bleeding", "present"],
  ])("%s → %s", (text, want) => {
    expect(extractReadings(text).patch.symptoms?.bleeding).toBe(want);
  });
});

describe("local and server extraction are reconciled safely", () => {
  const base = emptyInput(scenarios[0].patient);
  it("a server 'present' never becomes absent because the local parser said absent", () => {
    const text = "रक्तस्राव नहीं रुक रहा";
    const local = { ...base, symptoms: { bleeding: "absent" as const } };
    const out = reconcileServerFields(base, local, text, {
      symptoms: ["bleeding"],
    });
    expect(out.symptoms.bleeding).toBe("uncertain");
  });
  it("uses the server value when only the server read a number (spoken number words)", () => {
    const text = "BP ek sau tees by pachasi";
    const local = mergeTranscript(base, text);
    const out = reconcileServerFields(base, local, text, {
      bp_systolic: 130,
      bp_diastolic: 85,
    });
    expect(out).toMatchObject({ systolic: 130, diastolic: 85 });
  });
  it("clears and re-asks a number when local and server disagree", () => {
    const text = "BP 130 by 85";
    const local = mergeTranscript(base, text);
    const out = reconcileServerFields(base, local, text, {
      bp_systolic: 150,
      bp_diastolic: 85,
    });
    expect(out.systolic).toBeNull();
    expect(out.unclear).toContain("systolic");
    expect(out.diastolic).toBe(85);
  });
  it("never removes a symptom the local parser found present", () => {
    const text = "severe headache";
    const local = mergeTranscript(base, text);
    const out = reconcileServerFields(base, local, text, { symptoms: [] });
    expect(out.symptoms.severe_headache).toBe("present");
  });
});

describe("spoken numbers", () => {
  it.each([
    ["एक सौ बावन बाय एक सौ चार", "152 बाय 104"],
    ["ek sau tees by pachasi", "130 by 85"],
    ["ek sau tees / pachaasi", "130 / 85"],
    ["एकशे पस्तीस बाय अठ्ठ्याऐंशी", "135 बाय 88"],
    ["one forty by ninety", "140 by 90"],
    ["one hundred and forty", "140"],
    ["pain and swelling", "pain and swelling"],
  ])("%s → %s", (spoken, digits) => {
    expect(wordsToDigits(spoken)).toBe(digits);
  });
  it("keeps ordinary words that only look like numbers", () => {
    expect(wordsToDigits("do you have pain")).toBe("do you have pain");
  });
});

describe("answers to a single guided question", () => {
  it.each([
    ["140", "systolic", { systolic: 140 }],
    ["140 है", "systolic", { systolic: 140 }],
    ["ऊपर वाला 140", "systolic", { systolic: 140 }],
    ["upper number is one forty", "systolic", { systolic: 140 }],
    ["एक सौ चालीस", "systolic", { systolic: 140 }],
    ["BP 140 by 90", "systolic", { systolic: 140, diastolic: 90 }],
    ["140 90", "systolic", { systolic: 140, diastolic: 90 }],
    ["नब्बे", "diastolic", { diastolic: 90 }],
    ["neeche wala 90 hai", "diastolic", { diastolic: 90 }],
    ["nau point paanch", "hb", { hb: 9.5 }],
    ["हीमोग्लोबिन 9.5 है", "hb", { hb: 9.5 }],
    ["आठवां महीना", "gestation", { gestation: 8 }],
  ] as const)("%s (%s)", (text, field, want) => {
    expect(answerForField(text, field)).toMatchObject(want);
  });
  it("refuses answers with no believable value", () => {
    expect(answerForField("पता नहीं", "systolic")).toBeNull();
    expect(answerForField("14", "systolic")).toBeNull();
  });
  it("fills the field in the guided merge instead of asking again", () => {
    const base = emptyInput(scenarios[0].patient);
    const next = mergeTranscript(base, "ऊपर वाला एक सौ चालीस है", "systolic");
    expect(next.systolic).toBe(140);
    expect(next.unclear).not.toContain("systolic");
  });
});

describe("first-utterance BP formats", () => {
  it.each([
    ["BP 140 by 90", 140, 90],
    ["BP 140/90", 140, 90],
    ["BP 140 90", 140, 90],
    ["BP hai 140 aur 90", 140, 90],
    ["बीपी एक सौ चालीस बाय नब्बे", 140, 90],
    ["130 by 85, 8 mahine", 130, 85],
  ])("%s", (text, sys, dia) => {
    expect(extractReadings(text).patch).toMatchObject({
      systolic: sys,
      diastolic: dia,
    });
  });
  it("keeps the upper number when only it is said, so only the lower one is asked", () => {
    expect(extractReadings("BP 140, Hb 9").patch).toMatchObject({
      systolic: 140,
      hb: 9,
    });
    expect(extractReadings("BP 140, Hb 9").patch.diastolic).toBeUndefined();
  });
});

describe("Kannada and Tamil numbers 1–199 (3.5)", () => {
  it.each([
    ["ಇಪ್ಪತ್ತೊಂದು", "21"],
    ["ಇಪ್ಪತ್ಮೂರು", "23"],
    ["ನಲವತ್ತೈದು", "45"],
    ["ನೂರೈವತ್ತೆರಡು", "152"],
    ["ನೂರ ಐವತ್ತೆರಡು", "152"],
    ["ಇಪ್ಪತ್ತು ಮೂರು", "23"],
    ["இருபத்தொன்று", "21"],
    ["இருபத்துமூன்று", "23"],
    ["நாற்பத்தைந்து", "45"],
    ["நூற்றைம்பத்திரண்டு", "152"],
    ["நூறு நாற்பது", "140"],
    ["நூற்று இருபது", "120"],
  ])("%s -> %s", (words, digits) => {
    expect(wordsToDigits(words)).toBe(digits);
  });
  it("extracts a spoken Kannada and Tamil BP", () => {
    expect(extractReadings("ಬಿಪಿ ನೂರೈವತ್ತೆರಡು ಮತ್ತು ತೊಂಬತ್ತು").patch).toMatchObject({
      systolic: 152,
      diastolic: 90,
    });
    expect(extractReadings("பிபி நூற்று நாற்பது பை தொண்ணூறு").patch).toMatchObject(
      { systolic: 140, diastolic: 90 },
    );
  });
});

describe("all-at-once voice answers", () => {
  it("reads a combined answer with an unlabelled Hb", () => {
    const next = mergeTranscript(
      emptyInput("p1"),
      "सातवा महिना, BP 120 बाय 80, 10.5",
      ["gestation", "systolic", "diastolic", "hb"],
    );
    expect(next).toMatchObject({
      gestation: 7,
      systolic: 120,
      diastolic: 80,
      hb: 10.5,
    });
  });
  it("leaves an ambiguous bare number unassigned", () => {
    // 7 fits both month and Hb: never guessed.
    const patch = assignUnlabelled("7", ["gestation", "hb"], {});
    expect(patch).toEqual({});
  });
  it("takes a lone lower BP number only when the upper one is known", () => {
    expect(
      assignUnlabelled("88", ["diastolic", "hb"], {}, { systolic: 135 }),
    ).toEqual({ diastolic: 88 });
    expect(assignUnlabelled("88", ["systolic", "diastolic"], {})).toEqual({});
  });
  it("recognises a plain 'no problem' answer in every language", () => {
    for (const text of [
      "No",
      "nothing",
      "कोई तकलीफ़ नहीं है",
      "काही त्रास नाही",
      "ಏನೂ ತೊಂದರೆ ಇಲ್ಲ",
      "எதுவும் இல்லை",
    ])
      expect(isNoneReply(text), text).toBe(true);
    for (const text of ["bleeding hai", "सिरदर्द है", "ರಕ್ತಸ್ರಾವ ಇಲ್ಲ", "yes"])
      expect(isNoneReply(text), text).toBe(false);
  });
  it("tells the server which question was asked", () => {
    expect(questionHint(["gestation", "hb"])).toContain("month of pregnancy");
    expect(questionHint("symptoms")).toContain("danger sign");
    expect(questionHint()).toBeUndefined();
  });
  it("records a sign the server heard denied as absent, but never overrides a local 'present'", () => {
    const current = emptyInput("p1");
    const local = mergeTranscript(current, "सिरदर्द तेज सिरदर्द है", "symptoms");
    const next = reconcileServerFields(
      current,
      local,
      "सिरदर्द तेज सिरदर्द है",
      { negative_symptoms: ["bleeding", "severe_headache"] },
      "symptoms",
    );
    expect(next.symptoms.bleeding).toBe("absent");
    expect(next.symptoms.severe_headache).toBe("present");
  });
});

describe("other complaints", () => {
  it("adds the extractor's complaints once, in her words with an English label", () => {
    const current = emptyInput("p1");
    const text = "उनको हल्का सा पेट में दर्द है";
    const local = mergeTranscript(current, text, "symptoms");
    const complaint = { en: "mild abdominal pain", said: "हल्का सा पेट में दर्द" };
    const next = reconcileServerFields(
      current,
      local,
      text,
      { complaints: [complaint] },
      "symptoms",
    );
    expect(next.complaints).toEqual([complaint]);
    expect(addComplaints(next.complaints, [complaint])).toHaveLength(1);
    // Never a danger sign, never a risk change.
    expect(Object.keys(next.symptoms)).toEqual([]);
    expect(evaluateVisit(next).level).toBe(evaluateVisit(current).level);
    expect(toStructured(next).other_complaints).toEqual([
      "mild abdominal pain (हल्का सा पेट में दर्द)",
    ]);
  });
});

describe("danger-sign safety net for complaints", () => {
  it("turns a danger-sounding complaint into an uncertain danger sign, not a note", () => {
    const current = emptyInput("p1");
    const text = "ತಲೆನೋವು ಜೋರಾಗಿದೆ, ಸ್ವಲ್ಪ ವಾಂತಿ";
    const next = reconcileServerFields(
      current,
      mergeTranscript(current, text, "symptoms"),
      text,
      {
        complaints: [
          { en: "severe headache", said: "ತಲೆನೋವು ಜೋರಾಗಿದೆ" },
          { en: "vomiting", said: "ಸ್ವಲ್ಪ ವಾಂತಿ" },
        ],
      },
      "symptoms",
    );
    expect(next.symptoms.severe_headache).toBe("uncertain");
    expect(next.complaints?.map((c) => c.en)).toEqual(["vomiting"]);
  });
  it("leaves ordinary complaints alone", () => {
    for (const t of ["mild abdominal pain", "fever", "vomiting", "mild headache", "back pain"])
      expect(dangerSignFor(t), t).toBeNull();
  });
});

it("keeps an off-list 'symptom' from the server as a complaint", () => {
  const current = emptyInput("p1");
  const text = "காய்ச்சல் இருக்கு";
  const next = reconcileServerFields(
    current,
    mergeTranscript(current, text, "symptoms"),
    text,
    { symptoms: ["fever"], complaints: [{ en: "fever", said: "காய்ச்சல் இருக்கு" }] },
    "symptoms",
  );
  expect(next.complaints).toEqual([{ en: "fever", said: "காய்ச்சல் இருக்கு" }]);
});

it("reads Hindi 90s in both spellings and ड़ in either encoding", () => {
  expect(extractReadings("बीपी एक सौ अड़तालीस बाय चौरानवे").patch).toMatchObject({ systolic: 148, diastolic: 94 });
  expect(extractReadings("बीपी एक सौ अड़तालीस बाय चौरानबे").patch).toMatchObject({ systolic: 148, diastolic: 94 });
  expect(extractReadings("बीपी एक सौ अड़तालीस बाय नब्बे").patch).toMatchObject({ systolic: 148, diastolic: 90 });
});

describe("combined readings and spoken corrections", () => {
  const all = { gestation: 4, systolic: 120, diastolic: 80, hb: 10.2 };
  it.each([
    "Four months pregnant, BP 120 by 80, haemoglobin 10.2.",
    "ಗರ್ಭಿಣಿಗೆ ನಾಲ್ಕು ತಿಂಗಳು, ಬಿಪಿ ನೂರ ಇಪ್ಪತ್ತು ಬೈ ಎಂಬತ್ತು, ಹಿಮೋಗ್ಲೋಬಿನ್ ಹತ್ತು ಪಾಯಿಂಟ್ ಎರಡು.",
    // Real Prisma output for a Timbre-spoken read-back (labelled numbers, "level", full stops).
    "ಗೀತಾ ರಾವ್, ಗರ್ಭಧಾರಣೆಗೆ 4 ತಿಂಗಳು. BP ಮೇಲಿನ ಸಂಖ್ಯೆ 120. ಕೆಳಗಿನ ಸಂಖ್ಯೆ 80, ಹಿಮೋಗ್ಲೋಬಿನ್ ಮಟ್ಟ 10.2.",
    "4 months pregnant BP 120 upon 80 HB 10 point 2",
    "चार महीने, बीपी 120 बटा 80, हीमोग्लोबिन 10.2",
    "BP upper number 120, lower number 80, Hb 10.2, 4 months",
  ])("reads every field from %s", (text) => {
    expect(extractReadings(text)).toEqual({ patch: all, unclear: [] });
  });
  it("keeps the fields it understood when one is missing", () => {
    expect(extractReadings("ನಾಲ್ಕು ತಿಂಗಳು, ಬಿಪಿ 120 ಬೈ 80").patch).toEqual({
      gestation: 4,
      systolic: 120,
      diastolic: 80,
    });
  });
  it.each([
    "Change pregnancy month from three to four.",
    "ಗರ್ಭಿಣಿಯ ತಿಂಗಳು ನಾಲ್ಕು.",
    "garbhiniya thingalu 4.",
    "ತಿಂಗಳು 3 ರಿಂದ 4",
  ])("corrects only the month from %s", (text) => {
    expect(spokenCorrection(text)).toEqual({
      patch: { gestation: 4 },
      unclear: [],
    });
  });
  it("never cuts a BP pair said with 'to'", () => {
    expect(spokenCorrection("BP 130 to 85").patch).toEqual({
      systolic: 130,
      diastolic: 85,
    });
  });
  it("corrects Hb and BP without touching other fields", () => {
    expect(spokenCorrection("ಹಿಮೋಗ್ಲೋಬಿನ್ ಹನ್ನೊಂದು").patch).toEqual({ hb: 11 });
    expect(spokenCorrection("BP from 120 by 80 to 130 by 85").patch).toEqual({
      systolic: 130,
      diastolic: 85,
    });
  });
});
