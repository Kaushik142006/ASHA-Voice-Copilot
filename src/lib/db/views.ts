import type { Snapshot } from "./repository";
import type { EnrichedAlert, EnrichedVisit } from "./mockStore";
export function enrichVisits(data: Snapshot): EnrichedVisit[] {
  return data.visits.map((visit) => {
    const person = data.beneficiaries.find(
      (b) => b.id === visit.beneficiary_id,
    );
    return {
      ...visit,
      patient_name: person?.full_name ?? "Unknown beneficiary",
      village_name:
        data.villages.find((v) => v.id === person?.village_id)?.name ??
        "Unknown village",
      asha_name:
        data.ashas.find((a) => a.id === visit.asha_id)?.full_name ??
        "Unknown ASHA",
    };
  });
}
export function enrichAlerts(data: Snapshot): EnrichedAlert[] {
  const visits = enrichVisits(data);
  return data.alerts
    .map((alert) => {
      const visit = visits.find((v) => v.id === alert.visit_id),
        person = data.beneficiaries.find((b) => b.id === visit?.beneficiary_id),
        village = data.villages.find((v) => v.id === person?.village_id);
      return {
        ...alert,
        rule_version: visit?.rule_version,
        patient_name: visit?.patient_name ?? "Unknown beneficiary",
        patient_age: person?.age ?? 0,
        village_name: visit?.village_name ?? "Unknown village",
        village_lat: village?.lat ?? undefined,
        village_lng: village?.lng ?? undefined,
        asha_name: visit?.asha_name ?? "Unknown ASHA",
        gestation_months: visit?.structured.gestation_months ?? undefined,
        bp_systolic: visit?.structured.bp_systolic ?? undefined,
        bp_diastolic: visit?.structured.bp_diastolic ?? undefined,
        hemoglobin: visit?.structured.hemoglobin ?? undefined,
        symptoms: visit?.structured.symptoms ?? [],
        risk_reasons: visit?.risk_reasons ?? [],
        raw_transcript: visit?.raw_transcript ?? undefined,
        language: visit?.language,
        confirmed_at: visit?.confirmed_at ?? undefined,
        negative_symptoms: visit?.structured.negative_symptoms ?? [],
        other_complaints: visit?.structured.other_complaints ?? [],
        reading_sources: visit?.structured.reading_sources,
        assessment_incomplete: visit?.assessment_incomplete,
      };
    })
    .sort((a, b) =>
      a.level === b.level
        ? b.created_at.localeCompare(a.created_at)
        : a.level === "Urgent"
          ? -1
          : 1,
    );
}
