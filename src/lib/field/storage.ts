import { offlineDb } from "@/lib/offline/dexieDb";
import { makeDemoSeed, fieldPatients } from "@/lib/db/demoSeed";
const demoPatients = fieldPatients(makeDemoSeed());
import { toStructured } from "./risk";
import { evaluateVisit } from "@/lib/risk";
import type { Database, Draft, Patient, Visit } from "./types";
import type { ExtractedFields } from "@/lib/llm/schema";
const KEY = "field-workspace";
let channel: BroadcastChannel | null = null;
function notify() {
  window.dispatchEvent(new Event("asha-data"));
  channel?.postMessage("changed");
}
export function subscribe(fn: () => void) {
  channel ??=
    typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel("asha-field")
      : null;
  channel?.addEventListener("message", fn);
  window.addEventListener("asha-data", fn);
  return () => {
    channel?.removeEventListener("message", fn);
    window.removeEventListener("asha-data", fn);
  };
}
async function workspace(): Promise<{
  patients: Patient[];
  draft: Draft | null;
}> {
  const row = await offlineDb.workspace.get(KEY);
  return (
    (row?.value as { patients: Patient[]; draft: Draft | null }) ?? {
      patients: demoPatients,
      draft: null,
    }
  );
}
export async function readDatabase(): Promise<Database> {
  const state = await workspace();
  const rows = await offlineDb.visits.toArray();
  return {
    ...state,
    visits: rows
      .filter((r) => r.field_visit)
      .map((r) => ({
        ...r.field_visit!,
        share:
          r.sync_status === "synced" ? ("local" as const) : ("queued" as const),
      }))
      .sort((a, b) => b.at.localeCompare(a.at)),
  };
}
export async function saveDraft(draft: Draft | null) {
  const state = await workspace();
  await offlineDb.workspace.put({ key: KEY, value: { ...state, draft } });
  notify();
}
export async function savePatient(patient: Patient) {
  const state = await workspace();
  await offlineDb.workspace.put({
    key: KEY,
    value: { ...state, patients: [...state.patients, patient] },
  });
  notify();
}
export async function commitVisit(visit: Visit) {
  if (visit.confirmed !== true)
    throw new Error("Explicit confirmation required");
  const structured = toStructured(visit.input) as ExtractedFields;
  const risk = evaluateVisit(structured);
  await offlineDb.transaction(
    "rw",
    offlineDb.visits,
    offlineDb.workspace,
    async () => {
      const existing = await offlineDb.visits.get(visit.clientId);
      if (existing) return;
      const state = await workspace();
      const patient = state.patients.find((p) => p.id === visit.patientId);
      if (!patient?.consent)
        throw new Error("Confirmed identity and consent required");
      await offlineDb.visits.add({
        client_id: visit.clientId,
        beneficiary_id: patient.id,
        asha_id: patient.ashaId,
        createdAt: visit.at,
        beneficiary_name: patient.name,
        village_name: patient.village,
        language: visit.language,
        raw_transcript: visit.input.transcript,
        structured,
        field_confidence: {},
        risk_level: risk.level,
        risk_reasons: risk.reasons,
        rule_version: risk.ruleVersion,
        sync_status: "pending",
        field_visit: { ...visit, share: "queued" },
      });
      await offlineDb.workspace.put({
        key: KEY,
        value: { ...state, draft: null },
      });
    },
  );
  notify();
  return visit;
}
let syncing: Promise<number> | null = null;
let queued: Promise<number> | null = null;
/**
 * Upload confirmed visits. A call made while an upload is running (a visit saved during the
 * 15 s background poll) runs again right after it, so the new visit is never left for the next poll.
 */
export function syncVisits(): Promise<number> {
  if (syncing) {
    queued ??= syncing
      .catch(() => 0)
      .then(() => {
        queued = null;
        return syncVisits();
      });
    return queued;
  }
  syncing = (async () => {
    let count = 0;
    const rows = await offlineDb.visits
      .where("sync_status")
      .anyOf("pending", "failed", "syncing")
      .toArray();
    for (const row of rows) {
      if (!row.field_visit) continue;
      try {
        await offlineDb.visits.update(row.client_id, {
          sync_status: "syncing",
        });
        const response = await fetch("/api/visits/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            client_id: row.client_id,
            beneficiary_id: row.beneficiary_id,
            asha_id: row.asha_id,
            beneficiary_name: row.beneficiary_name,
            village_name: row.village_name,
            language: row.language,
            raw_transcript: row.raw_transcript,
            structured: row.structured,
            field_confidence: row.field_confidence,
            confirmed_at: row.createdAt,
            corrections: Object.fromEntries(
              row.field_visit.corrections.map((c, i) => [
                `${c.field}_${i}`,
                { original: c.before, corrected: c.after },
              ]),
            ),
          }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (!data.visit?.id) throw new Error("Missing server acknowledgement");
        await offlineDb.visits.update(row.client_id, {
          sync_status: "synced",
          synced_at: new Date().toISOString(),
          sync_error: undefined,
        });
        count++;
      } catch (error) {
        await offlineDb.visits.update(row.client_id, {
          sync_status: "pending",
          sync_error: error instanceof Error ? error.message : "Sync failed",
        });
      }
    }
    notify();
    return count;
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}
/** Poll for real manual ANM actions on this ASHA's visits; a receipt alone is not an acknowledgement. */
export async function pullDeliveryStatuses() {
  const rows = (await offlineDb.visits.toArray()).filter(
    (row) => row.field_visit && row.sync_status === "synced",
  );
  if (!rows.length) return;
  // Own visits and their alert status only (the ASHA cannot read the ANM dashboard).
  const response = await fetch("/api/field/data", {
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (!response.ok) return;
  const data = (await response.json()) as {
    visits?: { id: string; client_id: string }[];
    alerts?: { visit_id: string; status: string; acknowledged_at?: string }[];
  };
  if (!Array.isArray(data.visits) || !Array.isArray(data.alerts)) return;
  let changed = false;
  for (const row of rows) {
    const visit = data.visits.find((v) => v.client_id === row.client_id);
    const alert = data.alerts.find((a) => a.visit_id === visit?.id);
    if (
      !alert ||
      !["new", "acknowledged", "referred", "closed"].includes(alert.status) ||
      row.field_visit!.anmStatus === alert.status
    )
      continue;
    await offlineDb.visits.update(row.client_id, {
      field_visit: {
        ...row.field_visit!,
        anmStatus: alert.status as Visit["anmStatus"],
        acknowledgedAt: alert.acknowledged_at,
        handled: alert.status === "closed",
      },
    });
    changed = true;
  }
  if (changed) notify();
}
export async function resetDatabase() {
  await offlineDb.transaction(
    "rw",
    offlineDb.visits,
    offlineDb.workspace,
    async () => {
      await offlineDb.visits.clear();
      await offlineDb.workspace.put({
        key: KEY,
        value: { patients: demoPatients, draft: null },
      });
    },
  );
  notify();
}

/** Refresh the one canonical household list without discarding offline visits or draft. */
export async function refreshHouseholds() {
  const response = await fetch("/api/field/data", {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Households could not be refreshed");
  const data = await response.json();
  if (!Array.isArray(data.patients))
    throw new Error("Invalid household response");
  const state = await workspace();
  await offlineDb.workspace.put({
    key: KEY,
    value: { ...state, patients: data.patients },
  });
  notify();
}
