import type { Alert, Visit } from "./schema";
import { makeDemoSeed } from "./demoSeed";
export interface EnrichedAlert extends Alert {
  rule_version?: string;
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
  language?: string;
  confirmed_at?: string;
  negative_symptoms?: string[];
  other_complaints?: string[];
  reading_sources?: Record<string, string>;
  assessment_incomplete?: boolean;
}

export interface EnrichedVisit extends Visit {
  patient_name: string;
  village_name: string;
  asha_name: string;
}

class MockDataStore {
  private data = makeDemoSeed();
  get facilities() {
    return this.data.facilities;
  }
  get villages() {
    return this.data.villages;
  }
  get ashas() {
    return this.data.ashas;
  }
  get profiles() {
    return this.data.profiles;
  }
  get beneficiaries() {
    return this.data.beneficiaries;
  }
  get visits() {
    return this.data.visits;
  }
  get alerts() {
    return this.data.alerts;
  }
  get auditLogs() {
    return this.data.audit;
  }
  set auditLogs(value: import("./schema").AuditLog[]) {
    this.data.audit = value;
  }
  private listeners = new Set<() => void>();
  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
  notifyListeners() {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch {
        console.warn("Demo store listener failed");
      }
    }
  }
  reset() {
    this.data = makeDemoSeed();
    this.notifyListeners();
  }
}
const demoGlobal = globalThis as typeof globalThis & {
  __ashaDemoStore?: MockDataStore;
};
export const mockStore = (demoGlobal.__ashaDemoStore ??= new MockDataStore());
