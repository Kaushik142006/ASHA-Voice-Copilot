import { it, expect } from "vitest";
import { spokenCorrection, correctedDraft } from "./corrections";
import { newDraft } from "./flow";
const draft = () => ({
  ...newDraft("p"),
  stage: "review" as const,
  input: {
    ...newDraft("p").input,
    gestation: 3,
    systolic: 120,
    diastolic: 80,
    hb: 5.5,
  },
});
for (const said of [
  "ಗರ್ಭಿಣಿಯ ತಿಂಗಳು 4",
  "ಗರ್ಭಧಾರಣೆಯ ತಿಂಗಳು ನಾಲ್ಕು",
  "grabhaniya thingalu 4",
  "pregnancy months 4",
  "4 months",
])
  it(`applies only the named month: ${said}`, () => {
    const parsed = spokenCorrection(said);
    expect(parsed.unclear).toEqual([]);
    expect(parsed.patch.gestation).toBe(4);
    const next = correctedDraft(draft(), parsed.patch, said)!;
    expect(next.input).toMatchObject({
      gestation: 4,
      systolic: 120,
      diastolic: 80,
      hb: 5.5,
    });
    expect(next.corrections).toMatchObject([
      { field: "gestation", before: 3, after: 4 },
    ]);
  });
it("does not guess a field from a bare number; accepts it with an explicit field selection", () => {
  expect(correctedDraft(draft(), spokenCorrection("4").patch)).toBeNull();
  expect(spokenCorrection("4", "gestation").patch.gestation).toBe(4);
});
it("refuses invalid correction values and retains unrelated symptoms", () => {
  const d = draft();
  d.input.symptoms = { bleeding: "absent" };
  expect(correctedDraft(d, { gestation: 14 })).toBeNull();
  expect(correctedDraft(d, { gestation: 4 })?.input.symptoms).toEqual({
    bleeding: "absent",
  });
});
