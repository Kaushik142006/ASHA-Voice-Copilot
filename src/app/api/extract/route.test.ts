import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
afterEach(() => vi.unstubAllEnvs());
it("does not invent patient data or readings in keyless mode", async () => {
  vi.stubEnv("SARVAM_API_KEY", "");
  vi.stubEnv("LLM_PROVIDER", "mock");
  const response = await POST(
    new NextRequest("http://localhost/api/extract", {
      method: "POST",
      body: JSON.stringify({
        transcript: "Please repeat that",
        language: "en",
      }),
      headers: { "Content-Type": "application/json" },
    }),
  );
  const data = await response.json();
  expect(data.provider).toBe("local");
  expect(data.fields.bp_systolic).toBeNull();
  expect(data.fields.hemoglobin).toBeNull();
  expect(data.fields.name ?? null).toBeNull();
  expect(data.confidence).toEqual({});
});
it("extracts the worker’s actual keyless numbers and preserves symptom absence", async () => {
  vi.stubEnv("SARVAM_API_KEY", "");
  vi.stubEnv("LLM_PROVIDER", "mock");
  const response = await POST(
    new NextRequest("http://localhost/api/extract", {
      method: "POST",
      body: JSON.stringify({
        transcript: "7 months, BP 118 by 76, Hb 11.5, no bleeding",
        language: "en",
      }),
      headers: { "Content-Type": "application/json" },
    }),
  );
  const data = await response.json();
  expect(data.fields).toMatchObject({
    gestation_months: 7,
    bp_systolic: 118,
    bp_diastolic: 76,
    hemoglobin: 11.5,
    negative_symptoms: ["bleeding"],
  });
});
