import { describe, it, expect } from "vitest";
import {
  extractReadings,
  confirmationReply,
  mergeTranscript,
  reconcileServerFields,
} from "./voice";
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
    const out = reconcileServerFields(base, local, text, { symptoms: ["bleeding"] });
    expect(out.symptoms.bleeding).toBe("uncertain");
  });
  it("uses the server value when only the server read a number (spoken number words)", () => {
    const text = "BP ek sau tees by pachasi";
    const local = mergeTranscript(base, text);
    const out = reconcileServerFields(base, local, text, { bp_systolic: 130, bp_diastolic: 85 });
    expect(out).toMatchObject({ systolic: 130, diastolic: 85 });
  });
  it("clears and re-asks a number when local and server disagree", () => {
    const text = "BP 130 by 85";
    const local = mergeTranscript(base, text);
    const out = reconcileServerFields(base, local, text, { bp_systolic: 150, bp_diastolic: 85 });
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
