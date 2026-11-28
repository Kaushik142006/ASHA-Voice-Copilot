import { describe, expect, it, vi } from "vitest";
import { numbersPreserved, translateAnswer } from "./translate";

const answer = "3 urgent visits in Rampur. Latest BP 152/104, Hb 9.1.";
const reply = (translated_text: string, ok = true) =>
  vi
    .fn()
    .mockResolvedValue({
      ok,
      status: ok ? 200 : 500,
      json: async () => ({ translated_text }),
    });

describe("enquiry answer translation (B21)", () => {
  it("keeps a translation whose numbers are unchanged", async () => {
    const out = await translateAnswer(
      answer,
      "hi",
      "k",
      reply("रामपुर में 3 तत्काल भेंट। बीपी 152/104, एचबी 9.1।") as never,
    );
    expect(out.language).toBe("hi");
  });
  it("falls back to English when a number changes", async () => {
    const out = await translateAnswer(
      answer,
      "hi",
      "k",
      reply("रामपुर में 3 तत्काल भेंट। बीपी 125/104, एचबी 9.1।") as never,
    );
    expect(out).toMatchObject({ language: "en", text: answer });
    expect(out.note).toMatch(/number/);
  });
  it("falls back to English when the service fails", async () => {
    const out = await translateAnswer(
      answer,
      "ta",
      "k",
      reply("", false) as never,
    );
    expect(out.language).toBe("en");
  });
  it("does not call the service for English", async () => {
    const f = vi.fn();
    expect((await translateAnswer(answer, "en", "k", f as never)).text).toBe(
      answer,
    );
    expect(f).not.toHaveBeenCalled();
  });
  it("compares numbers as a set", () => {
    expect(numbersPreserved("BP 140/90 and Hb 8", "Hb 8, BP 140/90")).toBe(
      true,
    );
    expect(numbersPreserved("Hb 8.2", "Hb 8")).toBe(false);
  });
});

it("accepts a translation that writes a number as a word or in native digits", () => {
  expect(numbersPreserved("Asha More and 1 more.", "आशा मोरे और एक और।")).toBe(true);
  expect(numbersPreserved("4 Urgent, 3 Refer", "४ तत्काल, ३ संदर्भित")).toBe(true);
  expect(numbersPreserved("4 Urgent", "पाँच तत्काल")).toBe(false);
});
