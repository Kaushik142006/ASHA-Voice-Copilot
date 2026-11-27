import { ExtractedFields, ConfidenceMap } from "@/lib/llm/schema";
import { RiskResult } from "@/lib/risk";

export type AshaFlowStep =
  | "splash"
  | "lang_select"
  | "login"
  | "pin"
  | "home"
  | "recording"
  | "transcribing"
  | "extracting"
  | "confirming"
  | "correcting"
  | "scoring"
  | "result"
  | "past_visits"
  | "offline_queue"
  | "settings";

export interface StoredVisitDraft {
  id: string;
  clientId: string;
  createdAt: string;
  transcript: string;
  language: string;
  fields: ExtractedFields;
  confidence: ConfidenceMap;
  corrections?: Record<string, { original: unknown; corrected: unknown }>;
  riskResult?: RiskResult;
  status: "draft" | "confirmed" | "queued" | "synced";
}

export interface AshaState {
  currentStep: AshaFlowStep;
  language: string;
  isLoggedIn: boolean;
  phone: string;
  pin: string;
  // Live visit flow
  liveTranscript: string;
  recordingDuration: number;
  extractedRecord: ExtractedFields | null;
  confidenceMap: ConfidenceMap;
  missingFields: string[];
  activeCorrectionField: keyof ExtractedFields | null;
  riskResult: RiskResult | null;
  // History and queues
  recentVisits: StoredVisitDraft[];
  queuedVisits: StoredVisitDraft[];
  error: string | null;
  // Dev drawer toggles
  devMode: boolean;
  scenario: "sunita" | "anita" | "kavita" | "pooja" | "generic";
  sttProvider: "mock" | "wispr" | "sarvam" | "whisper";
  llmProvider: "mock" | "claude";
  isOffline: boolean;
  simulateMicFailure: boolean;
}

export type AshaAction =
  | { type: "SET_LANGUAGE"; language: string }
  | { type: "COMPLETE_SPLASH" }
  | { type: "LOGIN_SUCCESS"; phone: string }
  | { type: "SET_PIN"; pin: string }
  | { type: "NAVIGATE_TO"; step: AshaFlowStep }
  | { type: "START_RECORDING" }
  | { type: "STOP_RECORDING" }
  | { type: "SET_LIVE_TRANSCRIPT"; transcript: string }
  | { type: "UPDATE_RECORDING_TIMER"; duration: number }
  | { type: "START_TRANSCRIBING" }
  | { type: "TRANSCRIBE_SUCCESS"; transcript: string }
  | { type: "TRANSCRIBE_FAILURE"; error: string }
  | { type: "START_EXTRACTING" }
  | {
      type: "EXTRACT_SUCCESS";
      fields: ExtractedFields;
      confidence: ConfidenceMap;
      missing: string[];
    }
  | { type: "EXTRACT_FAILURE"; error: string }
  | { type: "START_CORRECTION"; field: keyof ExtractedFields }
  | {
      type: "APPLY_CORRECTION";
      field: keyof ExtractedFields;
      value: unknown;
    }
  | { type: "CANCEL_CORRECTION" }
  | { type: "CONFIRM_RECORD"; riskResult: RiskResult }
  | { type: "RESET_VISIT" }
  | { type: "LOGOUT" }
  | { type: "SET_SCENARIO"; scenario: "sunita" | "anita" | "kavita" | "pooja" | "generic" }
  | { type: "SET_STT_PROVIDER"; provider: "mock" | "wispr" | "sarvam" | "whisper" }
  | { type: "SET_LLM_PROVIDER"; provider: "mock" | "claude" }
  | { type: "TOGGLE_OFFLINE"; offline?: boolean }
  | { type: "TOGGLE_MIC_FAILURE"; simulate?: boolean }
  | { type: "HYDRATE_STATE"; state: Partial<AshaState> };

export const INITIAL_ASHA_STATE: AshaState = {
  currentStep: "home",
  language: "mr", // Marathi default for Rupali Patil
  isLoggedIn: true,
  phone: "9876543210",
  pin: "1234",
  liveTranscript: "",
  recordingDuration: 0,
  extractedRecord: null,
  confidenceMap: {},
  missingFields: [],
  activeCorrectionField: null,
  riskResult: null,
  recentVisits: [
    {
      id: "v-001",
      clientId: "cf000000-0000-0000-0000-000000000001",
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
      transcript: "सुनिता शिंदे, रामपूर, सात महिने गर्भवती, ब्लड प्रेशर 135/88, हिमोग्लोबिन 8.2",
      language: "mr",
      fields: {
        name: "Sunita Shinde",
        village: "Rampur",
        gestation_months: 7,
        bp_systolic: 135,
        bp_diastolic: 88,
        hemoglobin: 8.2,
        symptoms: [],
        out_of_range_flags: [],
      },
      confidence: { bp_systolic: 0.98, hemoglobin: 0.92 },
      riskResult: {
        level: "Refer",
        reasons: ["HB_LOW_REFER"],
        ruleVersion: "1.0",
      },
      status: "synced",
    },
    {
      id: "v-002",
      clientId: "cf000000-0000-0000-0000-000000000002",
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
      transcript: "अनिता पवार, रामपूर, आठवा महिना, बीपी 152/104, तीव्र डोकेदुखी",
      language: "mr",
      fields: {
        name: "Anita Pawar",
        village: "Rampur",
        gestation_months: 8,
        bp_systolic: 152,
        bp_diastolic: 104,
        hemoglobin: 9.1,
        symptoms: ["severe_headache"],
        out_of_range_flags: [],
      },
      confidence: { bp_systolic: 0.98, hemoglobin: 0.9 },
      riskResult: {
        level: "Urgent",
        reasons: ["BP_SEVERE", "DANGER_SYMPTOM_HEADACHE"],
        ruleVersion: "1.0",
      },
      status: "synced",
    },
  ],
  queuedVisits: [],
  error: null,
  devMode: true,
  scenario: "sunita",
  sttProvider: "mock",
  llmProvider: "mock",
  isOffline: false,
  simulateMicFailure: false,
};

export function ashaReducer(state: AshaState, action: AshaAction): AshaState {
  switch (action.type) {
    case "SET_LANGUAGE":
      return { ...state, language: action.language };

    case "COMPLETE_SPLASH":
      return { ...state, currentStep: state.isLoggedIn ? "home" : "lang_select" };

    case "LOGIN_SUCCESS":
      return { ...state, phone: action.phone, currentStep: "pin" };

    case "SET_PIN":
      return { ...state, pin: action.pin, isLoggedIn: true, currentStep: "home" };

    case "NAVIGATE_TO":
      return { ...state, currentStep: action.step, error: null };

    case "START_RECORDING":
      return {
        ...state,
        currentStep: "recording",
        liveTranscript: "",
        recordingDuration: 0,
        error: null,
      };

    case "SET_LIVE_TRANSCRIPT":
      return { ...state, liveTranscript: action.transcript };

    case "UPDATE_RECORDING_TIMER":
      return { ...state, recordingDuration: action.duration };

    case "STOP_RECORDING":
    case "START_TRANSCRIBING":
      return { ...state, currentStep: "transcribing" };

    case "TRANSCRIBE_SUCCESS":
      return { ...state, liveTranscript: action.transcript, currentStep: "extracting" };

    case "TRANSCRIBE_FAILURE":
      return { ...state, currentStep: "recording", error: action.error };

    case "START_EXTRACTING":
      return { ...state, currentStep: "extracting" };

    case "EXTRACT_SUCCESS":
      return {
        ...state,
        extractedRecord: action.fields,
        confidenceMap: action.confidence,
        missingFields: action.missing,
        currentStep: "confirming",
        error: null,
      };

    case "EXTRACT_FAILURE":
      return { ...state, currentStep: "confirming", error: action.error };

    case "START_CORRECTION":
      return { ...state, activeCorrectionField: action.field, currentStep: "correcting" };

    case "APPLY_CORRECTION":
      if (!state.extractedRecord) return state;
      return {
        ...state,
        extractedRecord: {
          ...state.extractedRecord,
          [action.field]: action.value,
        },
        confidenceMap: {
          ...state.confidenceMap,
          [action.field]: 1.0, // manually confirmed/corrected
        },
        activeCorrectionField: null,
        currentStep: "confirming",
      };

    case "CANCEL_CORRECTION":
      return { ...state, activeCorrectionField: null, currentStep: "confirming" };

    case "CONFIRM_RECORD": {
      const newDraft: StoredVisitDraft = {
        id: `v-${Date.now()}`,
        clientId: crypto.randomUUID ? crypto.randomUUID() : `cid-${Date.now()}`,
        createdAt: new Date().toISOString(),
        transcript: state.liveTranscript,
        language: state.language,
        fields: state.extractedRecord || { symptoms: [], out_of_range_flags: [] },
        confidence: state.confidenceMap,
        riskResult: action.riskResult,
        status: state.isOffline ? "queued" : "synced",
      };

      return {
        ...state,
        riskResult: action.riskResult,
        currentStep: "result",
        recentVisits: [newDraft, ...state.recentVisits],
        queuedVisits: state.isOffline
          ? [newDraft, ...state.queuedVisits]
          : state.queuedVisits,
      };
    }

    case "RESET_VISIT":
      return {
        ...state,
        currentStep: "home",
        liveTranscript: "",
        extractedRecord: null,
        confidenceMap: {},
        missingFields: [],
        riskResult: null,
        error: null,
      };

    case "LOGOUT":
      return {
        ...state,
        isLoggedIn: false,
        currentStep: "login",
      };

    case "SET_SCENARIO":
      return { ...state, scenario: action.scenario };

    case "SET_STT_PROVIDER":
      return { ...state, sttProvider: action.provider };

    case "SET_LLM_PROVIDER":
      return { ...state, llmProvider: action.provider };

    case "TOGGLE_OFFLINE":
      return {
        ...state,
        isOffline: action.offline !== undefined ? action.offline : !state.isOffline,
      };

    case "TOGGLE_MIC_FAILURE":
      return {
        ...state,
        simulateMicFailure:
          action.simulate !== undefined ? action.simulate : !state.simulateMicFailure,
      };

    case "HYDRATE_STATE":
      return { ...state, ...action.state };

    default:
      return state;
  }
}
