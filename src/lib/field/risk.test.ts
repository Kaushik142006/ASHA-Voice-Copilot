import { describe, expect, it } from "vitest";
import { emptyInput } from "./types";
import { uncertainDangerSymptoms } from "./risk";

const base = {
  ...emptyInput("p"),
  gestation: 7,
  systolic: 118,
  diastolic: 76,
  hb: 11.5,
};

describe("uncertainDangerSymptoms (B23)", () => {
  it("returns uncertain symptoms that would raise the risk level", () => {
    expect(
      uncertainDangerSymptoms({
        ...base,
        symptoms: { bleeding: "uncertain", severe_headache: "uncertain" },
      }).sort(),
    ).toEqual(["bleeding", "severe_headache"]);
  });
  it("ignores uncertain symptoms that do not change the level, and answered ones", () => {
    expect(
      uncertainDangerSymptoms({
        ...base,
        symptoms: { feet_swelling: "uncertain" },
      }),
    ).toEqual([]);
    expect(
      uncertainDangerSymptoms({ ...base, symptoms: { bleeding: "absent" } }),
    ).toEqual([]);
  });
  it("ignores a danger sign that cannot raise an already urgent visit", () => {
    expect(
      uncertainDangerSymptoms({
        ...base,
        systolic: 170,
        diastolic: 115,
        symptoms: { bleeding: "uncertain" },
      }),
    ).toEqual([]);
  });
});
