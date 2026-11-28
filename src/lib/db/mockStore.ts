import {
  MOCK_FACILITY_ID,
  MOCK_ANM_ID,
  MOCK_ASHAS,
  MOCK_VILLAGES,
  Visit,
  Alert,
  Beneficiary,
} from "./schema";

export interface EnrichedAlert extends Alert {
  patient_name: string;
  patient_age: number;
  village_name: string;
  village_lat?: number;
  village_lng?: number;
  asha_name: string;
  gestation_months?: number;
  bp_systolic?: number;
  bp_diastolic?: number;
  hemoglobin?: number;
  symptoms: string[];
  risk_reasons: string[];
  raw_transcript?: string;
  confirmed_at?: string;
  negative_symptoms?: string[];
  reading_sources?: Record<string, string>;
  assessment_incomplete?: boolean;
}

export interface EnrichedVisit extends Visit {
  patient_name: string;
  village_name: string;
  asha_name: string;
}

// Global in-memory storage for mock mode with zero API keys
class MockDataStore {
  private static instance: MockDataStore;

  public facilities = [
    {
      id: MOCK_FACILITY_ID,
      name: "PHC Rampur",
      type: "phc",
      district: "Pune",
      state: "Maharashtra",
    },
  ];

  public villages = MOCK_VILLAGES;
  public ashas = MOCK_ASHAS;

  public beneficiaries: Beneficiary[] = [
    {
      id: "e0000000-0000-0000-0000-000000000001",
      full_name: "Sunita Shinde",
      age: 24,
      village_id: "b0000000-0000-0000-0000-000000000001",
      asha_id: "d0000000-0000-0000-0000-000000000001",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "e0000000-0000-0000-0000-000000000002",
      full_name: "Anita Pawar",
      age: 28,
      village_id: "b0000000-0000-0000-0000-000000000001",
      asha_id: "d0000000-0000-0000-0000-000000000001",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "e0000000-0000-0000-0000-000000000003",
      full_name: "Kavita Kamble",
      age: 22,
      village_id: "b0000000-0000-0000-0000-000000000002",
      asha_id: "d0000000-0000-0000-0000-000000000002",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "e0000000-0000-0000-0000-000000000004",
      full_name: "Pooja Jadhav",
      age: 26,
      village_id: "b0000000-0000-0000-0000-000000000003",
      asha_id: "d0000000-0000-0000-0000-000000000003",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "e0000000-0000-0000-0000-000000000005",
      full_name: "Priya Shinde",
      age: 23,
      village_id: "b0000000-0000-0000-0000-000000000003",
      asha_id: "d0000000-0000-0000-0000-000000000003",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "e0000000-0000-0000-0000-000000000006",
      full_name: "Rekha Mane",
      age: 30,
      village_id: "b0000000-0000-0000-0000-000000000004",
      asha_id: "d0000000-0000-0000-0000-000000000004",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "e0000000-0000-0000-0000-000000000007",
      full_name: "Suman Waghmare",
      age: 25,
      village_id: "b0000000-0000-0000-0000-000000000005",
      asha_id: "d0000000-0000-0000-0000-000000000001",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "e0000000-0000-0000-0000-000000000008",
      full_name: "Lata Deshmukh",
      age: 29,
      village_id: "b0000000-0000-0000-0000-000000000002",
      asha_id: "d0000000-0000-0000-0000-000000000002",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "e0000000-0000-0000-0000-000000000009",
      full_name: "Geetha Rao",
      age: 29,
      village_id: "b0000000-0000-0000-0000-000000000002",
      asha_id: "d0000000-0000-0000-0000-000000000002",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: "e0000000-0000-0000-0000-000000000010",
      full_name: "Kavitha Kumar",
      age: 23,
      village_id: "b0000000-0000-0000-0000-000000000004",
      asha_id: "d0000000-0000-0000-0000-000000000004",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ];

  public visits: Visit[] = [];
  public alerts: Alert[] = [];
  public auditLogs: Array<{
    id: string;
    user_id: string;
    action: string;
    table_name: string;
    record_id: string;
    created_at: string;
    details: unknown;
  }> = [];

  private listeners: Array<() => void> = [];

  private constructor() {
    this.seedInitialData();
  }

  public static getInstance(): MockDataStore {
    if (!MockDataStore.instance) {
      MockDataStore.instance = new MockDataStore();
    }
    return MockDataStore.instance;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  public notifyListeners() {
    this.listeners.forEach((l) => {
      try {
        l();
      } catch (err) {
        console.error("MockDataStore notify error:", err);
      }
    });
  }

  public reset() {
    this.seedInitialData();
    this.notifyListeners();
  }

  public seedInitialData() {
    const now = Date.now();

    // Core visits from seed.sql
    this.visits = [
      {
        id: "f0000000-0000-0000-0000-000000000001",
        client_id: "cf000000-0000-0000-0000-000000000001",
        beneficiary_id: "e0000000-0000-0000-0000-000000000001",
        asha_id: "d0000000-0000-0000-0000-000000000001",
        visit_date: new Date(now - 1000 * 60 * 120).toISOString(),
        raw_transcript:
          "सुनिता शिंदे, रामपूर, सात महिने गर्भवती, ब्लड प्रेशर 135/88, हिमोग्लोबिन 8.2",
        language: "mr",
        audio_path: null,
        structured: {
          bp_systolic: 135,
          bp_diastolic: 88,
          hemoglobin: 8.2,
          gestation_months: 7,
          symptoms: [],
          weight: 58,
        },
        field_confidence: {
          bp_systolic: 0.97,
          bp_diastolic: 0.97,
          hemoglobin: 0.91,
          gestation_months: 0.99,
        },
        corrections: null,
        confirmed_at: new Date(now - 1000 * 60 * 115).toISOString(),
        risk_level: "Refer",
        risk_reasons: ["BP_ELEVATED", "HB_LOW_REFER"],
        rule_version: "1.0",
        created_at: new Date(now - 1000 * 60 * 120).toISOString(),
        synced_at: new Date(now - 1000 * 60 * 115).toISOString(),
      },
      {
        id: "f0000000-0000-0000-0000-000000000002",
        client_id: "cf000000-0000-0000-0000-000000000002",
        beneficiary_id: "e0000000-0000-0000-0000-000000000002",
        asha_id: "d0000000-0000-0000-0000-000000000001",
        visit_date: new Date(now - 1000 * 60 * 30).toISOString(),
        raw_transcript: "अनिता पवार, रामपूर, आठ महिने, बीपी 152/104, तीव्र डोकेदुखी",
        language: "mr",
        audio_path: null,
        structured: {
          bp_systolic: 152,
          bp_diastolic: 104,
          hemoglobin: 9.1,
          gestation_months: 8,
          symptoms: ["severe_headache"],
          weight: 62,
        },
        field_confidence: {
          bp_systolic: 0.98,
          bp_diastolic: 0.98,
          hemoglobin: 0.9,
          gestation_months: 0.99,
        },
        corrections: null,
        confirmed_at: new Date(now - 1000 * 60 * 25).toISOString(),
        risk_level: "Urgent",
        risk_reasons: ["BP_SEVERE", "DANGER_SYMPTOM_HEADACHE"],
        rule_version: "1.0",
        created_at: new Date(now - 1000 * 60 * 30).toISOString(),
        synced_at: new Date(now - 1000 * 60 * 25).toISOString(),
      },
      {
        id: "f0000000-0000-0000-0000-000000000003",
        client_id: "cf000000-0000-0000-0000-000000000003",
        beneficiary_id: "e0000000-0000-0000-0000-000000000003",
        asha_id: "d0000000-0000-0000-0000-000000000002",
        visit_date: new Date(now - 1000 * 60 * 180).toISOString(),
        raw_transcript:
          "ಕವಿತಾ ಕಾಂಬ್ಳೆ, ಶಿರೂರ್, ಐದನೇ ತಿಂಗಳು, ಬಿಪಿ 118/76, ಹಿಮೋಗ್ಲೋಬಿನ್ 11.2",
        language: "kn",
        audio_path: null,
        structured: {
          bp_systolic: 118,
          bp_diastolic: 76,
          hemoglobin: 11.2,
          gestation_months: 5,
          symptoms: [],
          weight: 55,
        },
        field_confidence: {
          bp_systolic: 0.99,
          bp_diastolic: 0.99,
          hemoglobin: 0.95,
          gestation_months: 0.99,
        },
        corrections: null,
        confirmed_at: new Date(now - 1000 * 60 * 176).toISOString(),
        risk_level: "Normal",
        risk_reasons: [],
        rule_version: "1.0",
        created_at: new Date(now - 1000 * 60 * 180).toISOString(),
        synced_at: new Date(now - 1000 * 60 * 175).toISOString(),
      },
      {
        id: "f0000000-0000-0000-0000-000000000004",
        client_id: "cf000000-0000-0000-0000-000000000004",
        beneficiary_id: "e0000000-0000-0000-0000-000000000004",
        asha_id: "d0000000-0000-0000-0000-000000000003",
        visit_date: new Date(now - 1000 * 60 * 45).toISOString(),
        raw_transcript: "पूजा जाधव, वडगांव, 6 महीने, बीपी 120/78, हीमोग्लोबिन 6.4",
        language: "hi",
        audio_path: null,
        structured: {
          bp_systolic: 120,
          bp_diastolic: 78,
          hemoglobin: 6.4,
          gestation_months: 6,
          symptoms: ["fatigue"],
          weight: 52,
        },
        field_confidence: {
          bp_systolic: 0.95,
          bp_diastolic: 0.95,
          hemoglobin: 0.93,
          gestation_months: 0.99,
        },
        corrections: null,
        confirmed_at: new Date(now - 1000 * 60 * 40).toISOString(),
        risk_level: "Urgent",
        risk_reasons: ["HB_CRITICAL"],
        rule_version: "1.0",
        created_at: new Date(now - 1000 * 60 * 45).toISOString(),
        synced_at: new Date(now - 1000 * 60 * 35).toISOString(),
      },
    ];

    // Seed historical visits
    for (let i = 1; i <= 26; i++) {
      const daysAgo = Math.floor(i / 4) + 1;
      const bIdx = i % 8;
      const ashaIdx = i % 4;
      const isUrgent = i % 7 === 0;
      const isRefer = !isUrgent && i % 3 === 0;
      const riskLevel = isUrgent ? "Urgent" : isRefer ? "Refer" : "Normal";
      const sys = isUrgent ? 162 : isRefer ? 142 : 118;
      const dia = isUrgent ? 104 : isRefer ? 92 : 76;
      const hb = isUrgent ? 6.8 : isRefer ? 8.8 : 11.4;

      this.visits.push({
        id: `f1000000-0000-0000-0000-${String(i).padStart(12, "0")}`,
        client_id: `cf100000-0000-0000-0000-${String(i).padStart(12, "0")}`,
        beneficiary_id: this.beneficiaries[bIdx].id,
        asha_id: this.ashas[ashaIdx].id,
        visit_date: new Date(
          now - daysAgo * 86400000 - i * 1800000,
        ).toISOString(),
        raw_transcript: "Historical antenatal routine visit record",
        language: (["mr", "hi", "kn", "ta"] as const)[i % 4],
        audio_path: null,
        structured: {
          bp_systolic: sys,
          bp_diastolic: dia,
          hemoglobin: hb,
          gestation_months: 4 + (i % 5),
          symptoms: [],
        },
        field_confidence: { bp_systolic: 0.98, hemoglobin: 0.95 },
        corrections: null,
        confirmed_at: new Date(now - daysAgo * 86400000).toISOString(),
        risk_level: riskLevel,
        risk_reasons: isUrgent ? ["BP_SEVERE"] : isRefer ? ["BP_ELEVATED"] : [],
        rule_version: "1.0",
        created_at: new Date(now - daysAgo * 86400000).toISOString(),
        synced_at: new Date(now - daysAgo * 86400000).toISOString(),
      });
    }

    // Alerts matching the seed
    this.alerts = [
      {
        id: "g0000000-0000-0000-0000-000000000001",
        visit_id: "f0000000-0000-0000-0000-000000000001",
        level: "Refer",
        status: "new",
        acknowledged_by: null,
        acknowledged_at: null,
        escalate_at: new Date(now + 1000 * 60 * 60 * 22).toISOString(),
        created_at: new Date(now - 1000 * 60 * 115).toISOString(),
        updated_at: new Date(now - 1000 * 60 * 115).toISOString(),
      },
      {
        id: "g0000000-0000-0000-0000-000000000002",
        visit_id: "f0000000-0000-0000-0000-000000000002",
        level: "Urgent",
        status: "new",
        acknowledged_by: null,
        acknowledged_at: null,
        // Escalation in 10 minutes for countdown demonstration
        escalate_at: new Date(now + 1000 * 60 * 10).toISOString(),
        created_at: new Date(now - 1000 * 60 * 25).toISOString(),
        updated_at: new Date(now - 1000 * 60 * 25).toISOString(),
      },
      {
        id: "g0000000-0000-0000-0000-000000000003",
        visit_id: "f0000000-0000-0000-0000-000000000004",
        level: "Urgent",
        status: "acknowledged",
        acknowledged_by: MOCK_ANM_ID,
        acknowledged_at: new Date(now - 1000 * 60 * 30).toISOString(),
        escalate_at: new Date(now + 1000 * 60 * 60 * 4).toISOString(),
        created_at: new Date(now - 1000 * 60 * 40).toISOString(),
        updated_at: new Date(now - 1000 * 60 * 30).toISOString(),
      },
    ];
  }

  // Get enriched alert with beneficiary, village, ASHA, and visit data
  public getEnrichedAlerts(): EnrichedAlert[] {
    return this.alerts.map((alert) => {
      const visit = this.visits.find((v) => v.id === alert.visit_id);
      const beneficiary = this.beneficiaries.find(
        (b) => b.id === visit?.beneficiary_id,
      );
      const village = this.villages.find(
        (v) => v.id === beneficiary?.village_id,
      );
      const asha = this.ashas.find((a) => a.id === visit?.asha_id);

      return {
        ...alert,
        patient_name: beneficiary?.full_name || "Sunita Shinde",
        patient_age: beneficiary?.age || 24,
        village_name: village?.name || "Rampur",
        village_lat: village?.lat,
        village_lng: village?.lng,
        asha_name: asha?.full_name || "Rupali Patil",
        gestation_months: visit?.structured.gestation_months ?? undefined,
        bp_systolic: visit?.structured.bp_systolic ?? undefined,
        bp_diastolic: visit?.structured.bp_diastolic ?? undefined,
        hemoglobin: visit?.structured.hemoglobin ?? undefined,
        symptoms: visit?.structured.symptoms || [],
        risk_reasons: visit?.risk_reasons || [],
        raw_transcript: visit?.raw_transcript ?? undefined,
        confirmed_at: visit?.confirmed_at ?? undefined,
        negative_symptoms: visit?.structured.negative_symptoms ?? [],
        reading_sources: visit?.structured.reading_sources,
        assessment_incomplete: visit?.assessment_incomplete,
      };
    });
  }

  // Get enriched visits
  public getEnrichedVisits(): EnrichedVisit[] {
    return this.visits.map((visit) => {
      const beneficiary = this.beneficiaries.find(
        (b) => b.id === visit.beneficiary_id,
      );
      const village = this.villages.find(
        (v) => v.id === beneficiary?.village_id,
      );
      const asha = this.ashas.find((a) => a.id === visit.asha_id);

      return {
        ...visit,
        patient_name: beneficiary?.full_name || "Sunita Shinde",
        village_name: village?.name || "Rampur",
        asha_name: asha?.full_name || "Rupali Patil",
      };
    });
  }
}

// Route bundles and development reloads share one demo store in this Node process.
// This is deliberately not durable storage or a multi-instance production database.
const demoGlobal = globalThis as typeof globalThis & {
  __ashaDemoStore?: MockDataStore;
};
export const mockStore = (demoGlobal.__ashaDemoStore ??=
  MockDataStore.getInstance());
