export type Locale = "en" | "mr" | "hi" | "kn" | "ta";
export type Level = "red" | "amber" | "none";
export type Source = "today" | "mcp_card";
export const SYMPTOMS = [
  "bleeding",
  "convulsions",
  "unconsciousness",
  "severe_headache",
  "blurred_vision",
  "face_hands_swelling",
  "reduced_fetal_movement",
  "feet_swelling",
] as const;
export type Symptom = (typeof SYMPTOMS)[number];
export type Presence = "present" | "absent" | "uncertain";
export type Field = "gestation" | "systolic" | "diastolic" | "hb";
export interface Patient {
  ashaId?: string;
  id: string;
  name: string;
  native: Partial<Record<Locale, string>>;
  village: string;
  household: string;
  age: number;
  gestation: number;
  consent: boolean;
}
export interface VisitInput {
  patientId: string;
  gestation: number | null;
  systolic: number | null;
  diastolic: number | null;
  hb: number | null;
  sources: Record<Field, Source>;
  symptoms: Partial<Record<Symptom, Presence>>;
  transcript: string;
  unclear: Field[];
}
export interface RiskResult {
  level: Level;
  reasons: string[];
  missing: Field[];
  invalid: Field[];
  incomplete: boolean;
}
export interface Correction {
  field: Field;
  before: number | null;
  after: number | null;
  at: string;
}
export interface Visit {
  id: string;
  clientId: string;
  patientId: string;
  asha: string;
  language: Locale;
  at: string;
  input: VisitInput;
  risk: RiskResult;
  confirmed: true;
  corrections: Correction[];
  share: "queued" | "local";
  anmStatus?: "new" | "acknowledged" | "referred" | "closed";
  acknowledgedAt?: string;
  handled: boolean;
  outcome: string;
}
export interface Draft {
  id: string;
  stage: Stage;
  input: VisitInput;
  corrections: Correction[];
  patientConfirmed: boolean;
}
export type Stage = "identify" | "capture" | "review" | "result";
export interface Database {
  patients: Patient[];
  visits: Visit[];
  draft: Draft | null;
}
export const emptyInput = (patientId = ""): VisitInput => ({
  patientId,
  gestation: null,
  systolic: null,
  diastolic: null,
  hb: null,
  sources: {
    gestation: "today",
    systolic: "today",
    diastolic: "today",
    hb: "today",
  },
  symptoms: {},
  transcript: "",
  unclear: [],
});
