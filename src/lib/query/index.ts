/**
 * ANM natural-language enquiry.
 *
 * Safety design: the language model (Sarvam) only turns a question into a FILTER.
 * The filter is validated, names/villages are checked against real records, and the
 * filter is then run deterministically over stored visits. Every number and name in
 * the answer comes from stored data, never from model output.
 */
import { z } from "zod";

export const RISK_LEVELS = ["Normal", "Refer", "Urgent"] as const;
export const QUERY_SYMPTOMS = [
  "bleeding",
  "convulsions",
  "unconsciousness",
  "severe_headache",
  "blurred_vision",
  "face_hands_swelling",
  "reduced_fetal_movement",
  "feet_swelling",
] as const;

export const QueryFilterSchema = z.object({
  intent: z.enum(["patient_history", "search"]).default("search"),
  patient: z.string().nullable().default(null),
  village: z.string().nullable().default(null),
  levels: z.array(z.enum(RISK_LEVELS)).nullable().default(null),
  bp_systolic_min: z.number().nullable().default(null),
  bp_diastolic_min: z.number().nullable().default(null),
  hb_max: z.number().nullable().default(null),
  symptom: z.enum(QUERY_SYMPTOMS).nullable().default(null),
  since_days: z.number().int().positive().nullable().default(null),
  open_alerts_only: z.boolean().default(false),
  /** A person/place named in the question that matches no record. */
  unmatched_name: z.string().nullable().default(null),
});
export type QueryFilter = z.infer<typeof QueryFilterSchema>;

/** Minimal shape of a stored visit the query engine needs. */
export interface QueryableVisit {
  id: string;
  patient_name: string;
  village_name: string;
  asha_name: string;
  visit_date: string;
  risk_level?: string | null;
  risk_reasons: string[];
  structured: {
    bp_systolic?: number | null;
    bp_diastolic?: number | null;
    hemoglobin?: number | null;
    gestation_months?: number | null;
    symptoms: string[];
  };
}
export interface QueryableAlert {
  visit_id: string;
  status: string;
}

export interface QueryRow {
  visit_id: string;
  patient: string;
  village: string;
  asha: string;
  date: string;
  gestation: number | null;
  bp: string | null;
  hb: number | null;
  level: (typeof RISK_LEVELS)[number];
  reasons: string[];
  symptoms: string[];
  alert_status: string | null;
}

export interface QueryContext {
  patients: string[];
  villages: string[];
}

// ——— Rule-based parser (works with no API key, and is the fallback) ———————————

const SYMPTOM_WORDS: Record<(typeof QUERY_SYMPTOMS)[number], string[]> = {
  bleeding: ["bleeding", "bleed", "khoon", "रक्तस्राव", "खून"],
  convulsions: ["convulsion", "fits", "seizure", "दौरे", "आकडी"],
  unconsciousness: ["unconscious", "बेहोश", "बेशुद्ध"],
  severe_headache: ["headache", "sir dard", "सिरदर्द", "डोकेदुखी"],
  blurred_vision: ["blurred", "vision", "धुंधला", "धूसर"],
  face_hands_swelling: ["face swelling", "swollen face", "hand swelling"],
  reduced_fetal_movement: ["fetal movement", "baby movement", "हलचल"],
  feet_swelling: ["feet swelling", "swollen feet", "पैरों में सूजन"],
};

const DEVANAGARI_DIGITS = /[०-९]/g;
const toAsciiDigits = (s: string) =>
  s.replace(DEVANAGARI_DIGITS, (c) => String(c.charCodeAt(0) - 0x0966));

function matchName(question: string, names: string[]): string | null {
  const q = question.toLowerCase();
  // Full name first, then a unique first-name or surname match.
  const full = names.find((n) => q.includes(n.toLowerCase()));
  if (full) return full;
  const tokens = new Set(q.split(/[^\p{L}\p{M}]+/u).filter(Boolean));
  const partial = names.filter((n) =>
    n
      .toLowerCase()
      .split(/\s+/)
      .some((part) => tokens.has(part) || tokens.has(`${part}'s`)),
  );
  return partial.length === 1 ? partial[0] : null;
}

export function parseQueryRules(
  question: string,
  ctx: QueryContext,
): QueryFilter {
  const q = toAsciiDigits(question.toLowerCase());
  const patient = matchName(q.replace(/'s\b/g, ""), ctx.patients);
  const village = matchName(q, ctx.villages);

  const levels: (typeof RISK_LEVELS)[number][] = [];
  if (/urgent|emergency|critical|तातडी|तत्काल|गंभीर/.test(q))
    levels.push("Urgent");
  if (/\brefer|referral|रेफर/.test(q)) levels.push("Refer");
  if (/high[- ]risk|flagged|danger|risky|खतरा|धोका/.test(q) && !levels.length)
    levels.push("Urgent", "Refer");
  if (/\bnormal\b/.test(q) && !levels.length) levels.push("Normal");

  const num = (re: RegExp) => {
    const m = q.match(re);
    return m ? Number(m[1]) : null;
  };
  const bpPair = q.match(
    /(?:bp|blood pressure|बीपी)[^\d]{0,20}(\d{2,3})\s*(?:\/|by|over|बाय)\s*(\d{2,3})/,
  );
  const bp_systolic_min = bpPair
    ? Number(bpPair[1])
    : num(/(?:bp|blood pressure|बीपी|systolic)[^\d]{0,25}(\d{2,3})/);
  const bp_diastolic_min = bpPair ? Number(bpPair[2]) : null;
  const hb_max = num(
    /(?:hb|ha?emoglobin|हीमोग्लोबिन|हिमोग्लोबिन)[^\d]{0,25}(\d{1,2}(?:\.\d)?)/,
  );

  const symptom =
    (Object.entries(SYMPTOM_WORDS).find(([, words]) =>
      words.some((w) => q.includes(w)),
    )?.[0] as QueryFilter["symptom"]) ?? null;

  const since_days = /today|आज/.test(q)
    ? 1
    : /this week|last week|past week|7 days|इस हफ्ते|या आठवड/.test(q)
      ? 7
      : /this month|last month|30 days|इस महीने|या महिन/.test(q)
        ? 30
        : num(/(?:last|past)\s+(\d{1,3})\s+days?/);

  const lowHb = /low hb|anaemi|anemi|low ha?emoglobin|खून की कमी/.test(q);
  const highBp =
    /high bp|high blood pressure|hypertens|बीपी ज्यादा|उच्च रक्तदाब/.test(q);

  return QueryFilterSchema.parse({
    intent: patient ? "patient_history" : "search",
    patient,
    village,
    levels: levels.length ? levels : null,
    bp_systolic_min: bp_systolic_min ?? (highBp ? 140 : null),
    bp_diastolic_min,
    hb_max: hb_max ?? (lowHb ? 10.9 : null),
    symptom,
    since_days,
    open_alerts_only: /open|unacknowledged|pending|not acknowledged/.test(q),
  });
}

// ——— Sarvam parser ——————————————————————————————————————————————————————

function sarvamSystemPrompt(ctx: QueryContext) {
  return `You convert a health worker's question about antenatal home visits into a JSON search filter.
You never answer the question and never invent data. Output ONLY one JSON object, no markdown.
Known patients: ${ctx.patients.join(", ")}.
Known villages: ${ctx.villages.join(", ")}.
The question may be in English, Hindi, Marathi, Kannada, Tamil, or mixed, in any script.
Use a patient or village only if it clearly refers to one in the lists, and write it exactly as listed; otherwise null.
Schema:
{
 "intent": "patient_history" | "search",   // patient_history when the question is about one named patient
 "patient": string | null,
 "village": string | null,
 "levels": ["Normal"|"Refer"|"Urgent"] | null,   // "high risk"/"flagged" means ["Urgent","Refer"]
 "bp_systolic_min": number | null,   // "BP above 140" -> 140; "high BP" -> 140
 "bp_diastolic_min": number | null,
 "hb_max": number | null,            // "Hb below 9" -> 9; "anaemia"/"low Hb" -> 10.9
 "symptom": ${QUERY_SYMPTOMS.map((s) => `"${s}"`).join(" | ")} | null,
 "since_days": integer | null,       // today -> 1, this week -> 7, this month -> 30
 "open_alerts_only": boolean,        // true for unacknowledged / pending alerts
 "unmatched_name": string | null     // a person or place named in the question that is NOT in the lists
}
"urgent" alone means ["Urgent"] only; "refer"/"referral" alone means ["Refer"] only.`;
}

function extractJson(raw: string): unknown {
  const t = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start < 0 || end < start)
    throw new Error("No JSON object in model output");
  return JSON.parse(t.slice(start, end + 1));
}

export async function parseQuerySarvam(
  question: string,
  ctx: QueryContext,
  apiKey: string,
  timeoutMs = 20000,
): Promise<QueryFilter> {
  const res = await fetch("https://api.sarvam.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model: "sarvam-105b-conversations",
      temperature: 0,
      max_tokens: 400,
      messages: [
        { role: "system", content: sarvamSystemPrompt(ctx) },
        { role: "user", content: question },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Sarvam query parse failed (${res.status})`);
  const data = await res.json();
  const content: string | undefined = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Sarvam returned an empty completion");
  const filter = QueryFilterSchema.parse(extractJson(content));
  // Never trust a name the model produced: it must be an exact known record.
  if (filter.patient && !ctx.patients.includes(filter.patient)) {
    filter.unmatched_name ??= filter.patient;
    filter.patient = null;
  }
  if (filter.village && !ctx.villages.includes(filter.village)) {
    filter.unmatched_name ??= filter.village;
    filter.village = null;
  }
  if (!filter.patient && filter.intent === "patient_history")
    filter.intent = "search";
  return filter;
}

/** Stored visits use the risk engine's symptom names (e.g. "fits"), which differ for a few symptoms. */
const STORED_SYMPTOM_NAMES: Record<(typeof QUERY_SYMPTOMS)[number], string[]> =
  {
    bleeding: ["bleeding"],
    convulsions: ["convulsions", "fits"],
    unconsciousness: ["unconsciousness", "unconscious"],
    severe_headache: ["severe_headache", "headache"],
    blurred_vision: ["blurred_vision"],
    face_hands_swelling: ["face_hands_swelling", "swelling_feet_face"],
    reduced_fetal_movement: ["reduced_fetal_movement", "absent_fetal_movement"],
    feet_swelling: ["feet_swelling"],
  };

// ——— Deterministic execution ————————————————————————————————————————————

export function runQuery(
  filter: QueryFilter,
  visits: QueryableVisit[],
  alerts: QueryableAlert[],
  now = Date.now(),
): QueryRow[] {
  // A name we could not match must never silently widen into "all visits".
  if (filter.unmatched_name && !filter.patient && !filter.village) return [];
  const alertByVisit = new Map(alerts.map((a) => [a.visit_id, a.status]));
  return visits
    .filter((v) => {
      const s = v.structured;
      if (filter.patient && v.patient_name !== filter.patient) return false;
      if (filter.village && v.village_name !== filter.village) return false;
      if (
        filter.levels &&
        !filter.levels.includes((v.risk_level ?? "Normal") as never)
      )
        return false;
      if (filter.bp_systolic_min !== null || filter.bp_diastolic_min !== null) {
        const sysHit =
          filter.bp_systolic_min !== null &&
          (s.bp_systolic ?? 0) >= filter.bp_systolic_min;
        const diaHit =
          filter.bp_diastolic_min !== null &&
          (s.bp_diastolic ?? 0) >= filter.bp_diastolic_min;
        if (!sysHit && !diaHit) return false;
      }
      if (
        filter.hb_max !== null &&
        !(s.hemoglobin != null && s.hemoglobin <= filter.hb_max)
      )
        return false;
      if (
        filter.symptom &&
        !s.symptoms.some((x) =>
          STORED_SYMPTOM_NAMES[filter.symptom!].includes(x),
        )
      )
        return false;
      if (
        filter.since_days !== null &&
        now - Date.parse(v.visit_date) > filter.since_days * 86400000
      )
        return false;
      if (filter.open_alerts_only) {
        const st = alertByVisit.get(v.id);
        if (st !== "new" && st !== "acknowledged") return false;
      }
      return true;
    })
    .sort((a, b) => b.visit_date.localeCompare(a.visit_date))
    .map((v) => ({
      visit_id: v.id,
      patient: v.patient_name,
      village: v.village_name,
      asha: v.asha_name,
      date: v.visit_date,
      gestation: v.structured.gestation_months ?? null,
      bp:
        v.structured.bp_systolic != null && v.structured.bp_diastolic != null
          ? `${v.structured.bp_systolic}/${v.structured.bp_diastolic}`
          : null,
      hb: v.structured.hemoglobin ?? null,
      level: (v.risk_level as QueryRow["level"]) ?? "Normal",
      reasons: v.risk_reasons,
      symptoms: v.structured.symptoms,
      alert_status: alertByVisit.get(v.id) ?? null,
    }));
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** Describe the filter in plain words so the ANM can see what was searched. */
export function describeFilter(f: QueryFilter): string {
  const parts: string[] = [];
  if (f.patient) parts.push(`patient ${f.patient}`);
  if (f.village) parts.push(`village ${f.village}`);
  if (f.levels) parts.push(f.levels.join(" or "));
  if (f.bp_systolic_min !== null) parts.push(`systolic ≥ ${f.bp_systolic_min}`);
  if (f.bp_diastolic_min !== null)
    parts.push(`diastolic ≥ ${f.bp_diastolic_min}`);
  if (f.hb_max !== null) parts.push(`Hb ≤ ${f.hb_max}`);
  if (f.symptom) parts.push(f.symptom.replace(/_/g, " "));
  if (f.since_days !== null)
    parts.push(`last ${f.since_days} day${f.since_days > 1 ? "s" : ""}`);
  if (f.open_alerts_only) parts.push("open alerts");
  return parts.length ? parts.join(" · ") : "all visits";
}

/** Template answer built only from rows. */
export function answerFromRows(f: QueryFilter, rows: QueryRow[]): string {
  if (f.unmatched_name && !f.patient && !f.village)
    return `No patient or village named "${f.unmatched_name}" in these records.`;
  if (!rows.length) return `No visits found for ${describeFilter(f)}.`;
  if (f.intent === "patient_history" && f.patient) {
    const last = rows[0];
    const readings = [
      last.gestation != null ? `${last.gestation} months` : null,
      last.bp ? `BP ${last.bp}` : null,
      last.hb != null ? `Hb ${last.hb}` : null,
    ]
      .filter(Boolean)
      .join(", ");
    return `${f.patient}, ${last.village}: ${rows.length} visit${rows.length > 1 ? "s" : ""}. Last visit ${fmtDate(last.date)}: ${readings || "no readings"}. Flag: ${last.level}.`;
  }
  const urgent = rows.filter((r) => r.level === "Urgent").length;
  const refer = rows.filter((r) => r.level === "Refer").length;
  const names = [...new Set(rows.map((r) => r.patient))];
  const shown = names.slice(0, 4).join(", ");
  return `${rows.length} visit${rows.length > 1 ? "s match" : " matches"} ${describeFilter(f)}${urgent || refer ? ` (${urgent} Urgent, ${refer} Refer)` : ""}: ${shown}${names.length > 4 ? ` and ${names.length - 4} more` : ""}.`;
}
