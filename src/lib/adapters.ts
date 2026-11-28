// ============================================================
// ADAPTER INTERFACES — ASHA Voice Copilot
// Every external service sits behind one of these interfaces.
// Switch provider via ENV flags. MOCK implementations run with zero API keys.
// ============================================================

// ——— STT Adapter ————————————————————————————————————————————
export interface SttResult {
  transcript: string;
  language: string;
  /** Provider-reported confidence (0–1). Omitted when the provider gives none; never invented. */
  confidence?: number;
  durationMs?: number;
}

export interface SttAdapter {
  /** Transcribe an audio blob/file path to text */
  transcribe(audioBlob: Blob | ArrayBuffer, language: string): Promise<SttResult>;
}

// ——— Extract (LLM) Adapter ——————————————————————————————————
export interface ExtractedFields {
  bp_systolic?: number | null;
  bp_diastolic?: number | null;
  hemoglobin?: number | null;
  gestation_months?: number | null;
  weight?: number | null;
  symptoms?: string[];
  fetal_movement?: "reduced" | "normal" | "absent" | null;
  raw_name?: string | null;
  raw_village?: string | null;
}

export interface ExtractResult {
  fields: ExtractedFields;
  confidence: Record<string, number>;
  rawOutput?: string;
}

export interface ExtractAdapter {
  /** Extract structured health fields from a transcript */
  /** `question` is what the ASHA was just asked (English), so short answers like "no" or "120 80" make sense. */
  extract(
    transcript: string,
    language: string,
    question?: string,
  ): Promise<ExtractResult>;
}

// ——— TTS Adapter ————————————————————————————————————————————
export interface TtsAdapter {
  /** Speak text in the given language. Returns audio URL or plays directly. */
  speak(text: string, language: string): Promise<void>;
}

// ——— Notify Adapter —————————————————————————————————————————
export interface NotifyPayload {
  to: string; // phone/chat ID
  message: string;
  level: "Refer" | "Urgent";
  patientName?: string;
  visitId?: string;
}

export interface NotifyAdapter {
  /** Send alert notification to ANM */
  send(payload: NotifyPayload): Promise<{ success: boolean; messageId?: string }>;
}
