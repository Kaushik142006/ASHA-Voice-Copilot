import { describe, expect, it, vi } from "vitest";
import type { EnrichedAlert } from "@/lib/db/mockStore";
import { alertMessage, sendTelegram } from "./telegram";

const alert = {
  id: "a1",
  level: "Urgent",
  patient_name: "Sita <Devi>",
  patient_age: 24,
  village_name: "Shirur",
  asha_name: "Lakshmi",
  gestation_months: 8,
  bp_systolic: 165,
  bp_diastolic: 112,
  symptoms: ["blurred_vision"],
  risk_reasons: ["BP_URGENT", "DANGER_SYMPTOM_BLURRED_VISION"],
  assessment_incomplete: true,
} as unknown as EnrichedAlert;
const cfg = { token: "T", chatId: "42" };

describe("alertMessage", () => {
  it("escapes HTML, says not recorded for missing Hb, links the case", () => {
    const m = alertMessage(alert, "https://x.test/");
    expect(m).toContain("URGENT");
    expect(m).toContain("Sita &lt;Devi&gt;");
    expect(m).toContain("BP 165/112 mmHg · Hb not recorded");
    expect(m).toContain("Very high BP; Blurred vision");
    expect(m).toContain("Assessment incomplete");
    expect(m).toContain("https://x.test/anm/alerts?alert=a1");
    expect(m).not.toContain("undefined");
  });
  it("omits the link without a base URL", () => {
    expect(alertMessage(alert)).not.toContain("Open case");
  });
});

describe("sendTelegram", () => {
  it("returns the message id on success", async () => {
    const f = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true, result: { message_id: 7 } })),
    );
    const r = await sendTelegram("hi", cfg, f as unknown as typeof fetch);
    expect(r).toEqual({ status: "sent", messageId: "7" });
    const init = (f.mock.calls[0] as unknown[])[1] as RequestInit;
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ chat_id: "42", parse_mode: "HTML" });
  });
  it("reports Telegram errors", async () => {
    const f = async () =>
      new Response(JSON.stringify({ ok: false, description: "chat not found" }), { status: 400 });
    expect(await sendTelegram("hi", cfg, f as typeof fetch)).toEqual({
      status: "failed",
      error: "Telegram 400: chat not found",
    });
  });
  it("reports network failure", async () => {
    const f = async () => {
      throw new TypeError("fetch failed");
    };
    expect((await sendTelegram("hi", cfg, f as typeof fetch)).status).toBe("failed");
  });
});
