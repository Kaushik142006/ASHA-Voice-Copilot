// Single fictional dataset for memory, SQL seeding and the offline household cache.
// Never use this module as a source of real patient consent or clinical validation.
import { evaluateVisit } from "@/lib/risk";
import {
  MOCK_ASHAS,
  MOCK_VILLAGES,
  MOCK_ANM_ID,
  MOCK_FACILITY_ID,
  type Profile,
} from "./schema";
import type { Snapshot } from "./repository";
import type { Patient } from "@/lib/field/types";
const id = (prefix: string, n: number) =>
  `${prefix}-0000-0000-0000-${String(n).padStart(12, "0")}`;
const names = [
  "Sunita Shinde",
  "Anita Pawar",
  "Kavita Kamble",
  "Pooja Jadhav",
  "Priya Shinde",
  "Rekha Mane",
  "Suman Waghmare",
  "Lata Deshmukh",
  "Geetha Rao",
  "Kavitha Kumar",
  "Asha More",
  "Nisha Patil",
  "Radha Jagtap",
  "Maya Kale",
  "Seema Sutar",
  "Neha Joshi",
  "Usha Naik",
  "Rani Sawant",
  "Sita Kadam",
  "Veena Reddy",
  "Deepa Hegde",
  "Uma Shetty",
  "Leela Nair",
  "Anjali Das",
  "Chitra Devi",
];
const metadata: Record<
  number,
  { household: string; native: Patient["native"]; gestation: number }
> = {
  1: {
    household: "Ramesh Shinde",
    native: { mr: "सुनीता शिंदे", hi: "सुनीता शिंदे" },
    gestation: 7,
  },
  2: {
    household: "Ganesh Pawar",
    native: { mr: "अनिता पवार", hi: "अनिता पवार" },
    gestation: 4,
  },
  4: { household: "Amit Jadhav", native: { hi: "पूजा जाधव" }, gestation: 6 },
  9: { household: "Suresh Rao", native: { kn: "ಗೀತಾ ರಾವ್" }, gestation: 8 },
  10: { household: "Ravi Kumar", native: { ta: "கவிதா குமார்" }, gestation: 5 },
};
export function makeDemoSeed(asOf = new Date()): Snapshot {
  const now = asOf.toISOString();
  const ashas = MOCK_ASHAS.map((a) => ({ ...a, created_at: now }));
  const profiles: Profile[] = [
    ...ashas.map((a) => ({
      id: a.profile_id!,
      full_name: a.full_name,
      role: "asha" as const,
      language: a.language,
      facility_id: MOCK_FACILITY_ID,
      village_id: a.village_id,
      created_at: now,
      updated_at: now,
    })),
    {
      id: MOCK_ANM_ID,
      full_name: "Sunanda Jadhav (demo)",
      role: "anm",
      language: "mr",
      facility_id: MOCK_FACILITY_ID,
      created_at: now,
      updated_at: now,
    },
    {
      id: id("c0000000", 6),
      full_name: "District officer (demo)",
      role: "mo",
      language: "en",
      district: "Pune",
      facility_id: MOCK_FACILITY_ID,
      created_at: now,
      updated_at: now,
    },
    {
      id: id("c0000000", 7),
      full_name: "Demo administrator",
      role: "admin",
      language: "en",
      facility_id: MOCK_FACILITY_ID,
      created_at: now,
      updated_at: now,
    },
  ];
  const beneficiaries = names.map((name, index) => {
    const n = index + 1,
      owner =
        n === 1 || n === 2 || n === 7
          ? 0
          : n === 3 || n === 8 || n === 9
            ? 1
            : n === 4 || n === 5
              ? 2
              : n === 6 || n === 10
                ? 3
                : index % 4;
    return {
      id: id("e0000000", n),
      full_name: name,
      age: [24, 28, 22, 26, 23, 30, 25, 29, 29, 23][index % 10],
      village_id: n === 7 ? MOCK_VILLAGES[4].id : ashas[owner].village_id,
      asha_id: ashas[owner].id,
      household: metadata[n]?.household ?? `Demo household ${n}`,
      native_names: metadata[n]?.native ?? {},
      gestation_months: metadata[n]?.gestation ?? 4 + (index % 5),
      demo_consent: true,
      created_at: now,
      updated_at: now,
    };
  });
  const visits = Array.from({ length: 100 }, (_, i) => {
    const person = beneficiaries[i % 25],
      worker = ashas.find((a) => a.id === person.asha_id)!;
    const at = new Date(
      // 30 min before the seed time, so every seeded acknowledgement is already in the past.
      asOf.getTime() -
        1800000 -
        ((i * 17) % 60) * 86400000 -
        (i % 12) * 3600000,
    ).toISOString();
    const structured = {
      bp_systolic: i % 10 === 0 ? 162 : i % 10 < 3 ? 142 : 118,
      bp_diastolic: i % 10 === 0 ? 112 : i % 10 < 3 ? 92 : 76,
      hemoglobin: i % 10 === 0 ? 6.8 : i % 10 < 3 ? 8.8 : 11.5,
      gestation_months: person.gestation_months,
      symptoms: [] as string[],
    };
    const risk = evaluateVisit(structured);
    return {
      id: id("f1000000", i + 1),
      client_id: id("cf100000", i + 1),
      beneficiary_id: person.id,
      asha_id: worker.id,
      visit_date: at,
      raw_transcript: "Fictional seeded ANC reading",
      language: worker.language,
      audio_path: null,
      structured,
      field_confidence: {},
      corrections: null,
      confirmed_at: at,
      risk_level: risk.level,
      assessment_incomplete: !!risk.incomplete,
      risk_reasons: risk.reasons,
      rule_version: risk.ruleVersion,
      created_at: at,
      synced_at: at,
    };
  }).sort((a, b) => b.visit_date.localeCompare(a.visit_date));
  const alerts = visits
    .filter((v) => v.risk_level !== "Normal")
    .map((v, i) => {
      // The 3 newest alerts stay open for the demo: urgent ones already acknowledged
      // (still open), refer ones waiting. Acknowledgement takes 2–8 min for urgent
      // and 10–45 min for refer, so the impact panel reflects a responsive ANM.
      const urgent = v.risk_level === "Urgent";
      const waiting = i < 3 && !urgent;
      const ackMinutes = urgent ? 2 + ((i * 5) % 7) : 10 + ((i * 7) % 36);
      return {
        id: id("a1000000", i + 1),
        visit_id: v.id,
        level: v.risk_level as "Refer" | "Urgent",
        status: waiting
          ? ("new" as const)
          : i < 3
            ? ("acknowledged" as const)
            : ("closed" as const),
        acknowledged_by: waiting ? null : MOCK_ANM_ID,
        acknowledged_at: waiting
          ? null
          : new Date(
              new Date(v.created_at).getTime() + ackMinutes * 60000,
            ).toISOString(),
        escalate_at: new Date(
          new Date(v.created_at).getTime() +
            (v.risk_level === "Urgent" ? 10 : 1440) * 60000,
        ).toISOString(),
        created_at: v.created_at,
        updated_at: v.created_at,
        delivery_status: "not_configured" as const,
      };
    });
  return {
    facilities: [
      {
        id: MOCK_FACILITY_ID,
        name: "PHC Rampur (fictional)",
        type: "phc",
        district: "Pune",
        state: "Maharashtra",
        created_at: now,
      },
    ],
    villages: MOCK_VILLAGES.map((v) => ({
      ...v,
      district: "Pune",
      facility_id: MOCK_FACILITY_ID,
      created_at: now,
    })),
    profiles,
    ashas,
    beneficiaries,
    visits,
    alerts,
    audit: [],
    settings: [
      {
        profile_id: MOCK_ANM_ID,
        urgent_escalation_minutes: 10,
        refer_escalation_minutes: 1440,
        notification_channel: "none",
        updated_at: now,
      },
    ],
  };
}
export function fieldPatients(
  data: Pick<Snapshot, "beneficiaries" | "villages" | "visits">,
): Patient[] {
  return data.beneficiaries.map((b) => ({
    id: b.id,
    ashaId: b.asha_id ?? undefined,
    name: b.full_name,
    native: b.native_names ?? {},
    village: data.villages.find((v) => v.id === b.village_id)?.name ?? "",
    household: b.household ?? "",
    age: b.age ?? 0,
    gestation: b.gestation_months ?? 0,
    consent: b.demo_consent === true,
  }));
}
