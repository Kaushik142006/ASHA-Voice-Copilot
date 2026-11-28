import { describe, expect, it } from "vitest";
import { kannadaNumber, prepareForSpeech, readbackSpeech } from "./speech";
import { emptyInput } from "./types";

describe("kannadaNumber", () => {
  it("spells the numbers Bulbul drops", () => {
    expect(kannadaNumber(120)).toBe("ನೂರ ಇಪ್ಪತ್ತು");
    expect(kannadaNumber(80)).toBe("ಎಂಬತ್ತು");
    expect(kannadaNumber(100)).toBe("ನೂರು");
    expect(kannadaNumber(210)).toBe("ಇನ್ನೂರ ಹತ್ತು");
    expect(kannadaNumber(0)).toBe("ಸೊನ್ನೆ");
    expect(kannadaNumber(400)).toBeNull();
  });
});

describe("prepareForSpeech", () => {
  it("spells Kannada numbers, decimals and BP pairs", () => {
    expect(prepareForSpeech("ರಕ್ತದೊತ್ತಡ 120/80, ಹಿಮೋಗ್ಲೋಬಿನ್ 6.2", "kn")).toBe(
      "ರಕ್ತದೊತ್ತಡ ನೂರ ಇಪ್ಪತ್ತು ಬೈ ಎಂಬತ್ತು, ಹಿಮೋಗ್ಲೋಬಿನ್ ಆರು ಪಾಯಿಂಟ್ ಎರಡು",
    );
    expect(prepareForSpeech("BP ೧೪೫ ಬೈ ೯೫", "kn")).toBe(
      "ಬಿಪಿ ನೂರ ನಲವತ್ತೈದು ಬೈ ತೊಂಬತ್ತೈದು",
    );
  });
  it("keeps digits for other languages but removes the slash and symbols", () => {
    expect(prepareForSpeech("BP · upper 120/80", "hi")).toBe("बीपी, upper 120 बटा 80");
    expect(prepareForSpeech("Hb 9.8", "ta")).toBe("ஹீமோகுளோபின் 9.8");
    expect(prepareForSpeech("BP 140/90", "en")).toBe("BP 140 by 90");
  });
});

describe("readbackSpeech", () => {
  const input = {
    ...emptyInput("p1"),
    gestation: 8,
    systolic: 145,
    diastolic: 95,
    hb: null,
    symptoms: { headache: "present", bleeding: "absent" } as const,
  };
  const label = (k: string) => ({ headache: "Headache", bleeding: "Bleeding" })[k] ?? k;
  it("reads like a sentence, says what is missing, and asks once", () => {
    expect(readbackSpeech("en", "Sunita", input, label)).toBe(
      "Sunita. 8 months pregnant. BP 145 by 95. Haemoglobin not measured. Has headache. No bleeding. Is this right? Say yes to save, or tell me the reading to change.",
    );
  });
  it("has no screen-label punctuation in any language", () => {
    for (const l of ["en", "hi", "mr", "kn", "ta"] as const) {
      const s = readbackSpeech(l, "X", input, label, false);
      expect(s).not.toMatch(/[·/]|undefined|null/);
    }
  });
});
