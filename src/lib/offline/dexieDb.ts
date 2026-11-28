import Dexie, { Table } from "dexie";
import { RiskResult, evaluateVisit } from "@/lib/risk";
import { ExtractedFields, ConfidenceMap } from "@/lib/llm/schema";

export interface OfflineVisitRecord {
  client_id: string; // Primary key (UUID for idempotency)
  createdAt: string;
  beneficiary_name: string;
  village_name: string;
  language: string;
  raw_transcript: string;
  audio_blob?: Blob;
  structured: ExtractedFields;
  field_confidence: ConfidenceMap;
  risk_level: "Normal" | "Refer" | "Urgent";
  risk_reasons: string[];
  rule_version: string;
  sync_status: "pending" | "syncing" | "synced" | "failed";
  sync_error?: string;
  synced_at?: string;
  beneficiary_id?: string;
  asha_id?: string;
  field_visit?: import("@/lib/field/types").Visit;
}

export class AshaOfflineDatabase extends Dexie {
  public visits!: Table<OfflineVisitRecord, string>;
  public workspace!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    super("AshaVoiceCopilotDB");
    this.version(1).stores({
      visits: "client_id, sync_status, beneficiary_name, createdAt, risk_level",
    });
    this.version(2).stores({
      visits: "client_id, sync_status, beneficiary_name, createdAt, risk_level",
      workspace: "key",
    });
  }
}

export const offlineDb = new AshaOfflineDatabase();

/**
 * Queue a confirmed visit into offline IndexedDB storage.
 * Evaluates the deterministic risk engine locally in the browser immediately.
 */
export async function queueOfflineVisit(params: {
  clientId?: string;
  beneficiaryName: string;
  villageName: string;
  language: string;
  rawTranscript: string;
  structured: ExtractedFields;
  confidence: ConfidenceMap;
  audioBlob?: Blob;
}): Promise<{ record: OfflineVisitRecord; riskResult: RiskResult }> {
  const clientId =
    params.clientId ||
    (crypto.randomUUID ? crypto.randomUUID() : `cid-${Date.now()}`);

  // Pure deterministic risk evaluation executes in the browser without network
  const riskResult = evaluateVisit({
    bp_systolic: params.structured.bp_systolic,
    bp_diastolic: params.structured.bp_diastolic,
    hemoglobin: params.structured.hemoglobin,
    gestation_months: params.structured.gestation_months,
    symptoms: params.structured.symptoms || [],
    fetal_movement: params.structured.fetal_movement,
  });

  const record: OfflineVisitRecord = {
    client_id: clientId,
    createdAt: new Date().toISOString(),
    beneficiary_name: params.beneficiaryName,
    village_name: params.villageName,
    language: params.language,
    raw_transcript: params.rawTranscript,
    audio_blob: params.audioBlob,
    structured: params.structured,
    field_confidence: params.confidence,
    risk_level: riskResult.level,
    risk_reasons: riskResult.reasons,
    rule_version: riskResult.ruleVersion,
    sync_status: "pending",
  };

  await offlineDb.visits.put(record);
  return { record, riskResult };
}

/**
 * Background and manual synchronizer.
 * Uploads queued visits to /api/visits/confirm idempotently by client_id.
 */
export async function syncOfflineQueue(): Promise<{
  syncedCount: number;
  failedCount: number;
  results: Array<{ client_id: string; success: boolean; error?: string }>;
}> {
  const pendingVisits = await offlineDb.visits
    .where("sync_status")
    .equals("pending")
    .toArray();

  if (pendingVisits.length === 0) {
    return { syncedCount: 0, failedCount: 0, results: [] };
  }

  let synced = 0;
  let failed = 0;
  const results: Array<{
    client_id: string;
    success: boolean;
    error?: string;
  }> = [];

  for (const visit of pendingVisits) {
    try {
      await offlineDb.visits.update(visit.client_id, {
        sync_status: "syncing",
      });

      const res = await fetch("/api/visits/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: visit.client_id,
          beneficiary_name: visit.beneficiary_name,
          village_name: visit.village_name,
          language: visit.language,
          raw_transcript: visit.raw_transcript,
          structured: visit.structured,
          field_confidence: visit.field_confidence,
          confirmed_at: visit.createdAt,
        }),
      });

      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}`);
      }

      await offlineDb.visits.update(visit.client_id, {
        sync_status: "synced",
        synced_at: new Date().toISOString(),
      });

      synced++;
      results.push({ client_id: visit.client_id, success: true });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Sync upload failed";
      await offlineDb.visits.update(visit.client_id, {
        sync_status: "pending",
        sync_error: errMsg,
      });
      failed++;
      results.push({
        client_id: visit.client_id,
        success: false,
        error: errMsg,
      });
    }
  }

  return { syncedCount: synced, failedCount: failed, results };
}
