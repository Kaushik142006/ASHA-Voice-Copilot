// Telegram Bot API delivery of high-risk alerts to the ANM (free; needs a bot token and chat id).
// The message holds only what the ANM needs to act on, and a link to the case. Server-only.
import type { EnrichedAlert } from "@/lib/db/mockStore";

export interface TelegramConfig {
  token: string;
  chatId: string;
  baseUrl?: string;
}

/** Bot token and the ANM chat id from the server environment; null when not configured. */
export function telegramConfig(): TelegramConfig | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) return null;
  return { token, chatId, baseUrl: process.env.APP_BASE_URL?.trim() || undefined };
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const REASON_TEXT: Record<string, string> = {
  BP_URGENT: "Very high BP",
  BP_ELEVATED: "High BP",
  HB_CRITICAL: "Severe anaemia",
  HB_LOW_REFER: "Moderate anaemia",
  MILD_ANAEMIA_ADVISE_IFA: "Mild anaemia",
  DANGER_SYMPTOM_HEADACHE_WITH_COMPANION: "Headache with blurred vision or fits",
};
function reasonText(code: string) {
  if (REASON_TEXT[code]) return REASON_TEXT[code];
  const key = Object.keys(REASON_TEXT).find((k) => code.startsWith(k));
  if (key) return REASON_TEXT[key];
  return code
    .replace(/^DANGER_SYMPTOM_/, "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());
}

/** Builds the alert message. Missing readings say "not recorded", never "undefined" (B14). */
export function alertMessage(a: EnrichedAlert, baseUrl?: string): string {
  const bp =
    a.bp_systolic != null
      ? `${a.bp_systolic}/${a.bp_diastolic ?? "?"} mmHg`
      : "not recorded";
  const hb = a.hemoglobin != null ? `${a.hemoglobin} g/dL` : "not recorded";
  const lines = [
    `${a.level === "Urgent" ? "🔴 URGENT" : "🟠 REFER"} high-risk visit`,
    `<b>${esc(a.patient_name)}</b>, ${esc(a.village_name)}${
      a.gestation_months ? ` · ${a.gestation_months} months` : ""
    }`,
    `BP ${bp} · Hb ${hb}`,
  ];
  if (a.symptoms.length)
    lines.push(`Symptoms: ${esc(a.symptoms.map((s) => s.replace(/_/g, " ")).join(", "))}`);
  if (a.risk_reasons.length)
    lines.push(`Why flagged: ${esc([...new Set(a.risk_reasons.map(reasonText))].join("; "))}`);
  lines.push(`ASHA: ${esc(a.asha_name)}`);
  if (a.assessment_incomplete) lines.push("⚠️ Assessment incomplete: some readings missing or unclear");
  if (baseUrl)
    lines.push(`Open case: ${esc(`${baseUrl.replace(/\/$/, "")}/anm/alerts?alert=${a.id}`)}`);
  lines.push("Flags only. Does not diagnose. Fictional demo data.");
  return lines.join("\n");
}

export type DeliveryResult =
  | { status: "sent"; messageId: string }
  | { status: "failed"; error: string };

export async function sendTelegram(
  text: string,
  cfg: TelegramConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<DeliveryResult> {
  try {
    const res = await fetchImpl(
      `https://api.telegram.org/bot${cfg.token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: cfg.chatId,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(5000),
      },
    );
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    };
    if (!res.ok || !data.ok)
      // Telegram's description never contains the token; keep it short for the audit trail.
      return {
        status: "failed",
        error: `Telegram ${res.status}: ${(data.description ?? "error").slice(0, 120)}`,
      };
    return { status: "sent", messageId: String(data.result?.message_id ?? "") };
  } catch (e) {
    return {
      status: "failed",
      error: e instanceof Error && e.name === "TimeoutError" ? "Telegram timed out" : "Telegram unreachable",
    };
  }
}
