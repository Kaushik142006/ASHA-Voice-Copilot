import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { mockStore } from "./mockStore";
import {
  AlertSchema,
  AshaSchema,
  AuditLogSchema,
  BeneficiarySchema,
  FacilitySchema,
  ProfileSchema,
  VillageSchema,
  VisitSchema,
  MOCK_ANM_ID,
  MOCK_FACILITY_ID,
  type Alert,
  type AuditLog,
  type Profile,
  type Visit,
} from "./schema";

export class RepositoryError extends Error {
  constructor(
    message: string,
    public status = 503,
  ) {
    super(message);
  }
}
export const SettingsSchema = z.object({
  profile_id: z.string().uuid(),
  urgent_escalation_minutes: z.number().int().min(1).max(1440),
  refer_escalation_minutes: z.number().int().min(1).max(10080),
  notification_channel: z.enum(["none", "telegram"]),
  updated_at: z.string(),
});
export type Settings = z.infer<typeof SettingsSchema>;
export const SnapshotSchema = z.object({
  facilities: z.array(FacilitySchema),
  villages: z.array(VillageSchema),
  profiles: z.array(ProfileSchema),
  ashas: z.array(AshaSchema),
  beneficiaries: z.array(BeneficiarySchema),
  visits: z.array(VisitSchema),
  alerts: z.array(AlertSchema),
  audit: z.array(AuditLogSchema),
  settings: z.array(SettingsSchema),
});
export type Snapshot = z.infer<typeof SnapshotSchema>;
export type ConfirmResult = {
  visit: Visit;
  alert: Alert | null;
  created: boolean;
};
export type AlertAction = "acknowledge" | "refer" | "close";
export interface Repository {
  readonly mode: "memory" | "supabase";
  snapshot(): Promise<Snapshot>;
  confirm(visit: Visit): Promise<ConfirmResult>;
  updateAlert(id: string, action: AlertAction, actor: string): Promise<Alert>;
  saveSettings(settings: Settings): Promise<Settings>;
  recordDelivery(id: string, delivery: Delivery): Promise<void>;
  reset(): Promise<void>;
}
/** Outcome of sending an alert notification (Telegram), stored on the alert. */
export type Delivery = {
  status: "sent" | "failed";
  messageId?: string;
  error?: string;
};
const state = globalThis as typeof globalThis & { __ashaSettings?: Settings[] };
const defaultSettings = (id: string): Settings => ({
  profile_id: id,
  urgent_escalation_minutes: 10,
  refer_escalation_minutes: 1440,
  notification_channel: "none",
  updated_at: new Date().toISOString(),
});
export function demoProfiles(): Profile[] {
  return mockStore.profiles;
}
export class MemoryRepository implements Repository {
  readonly mode = "memory" as const;
  async snapshot(): Promise<Snapshot> {
    return structuredClone({
      facilities: mockStore.facilities.map((f) => ({
        ...f,
        created_at: new Date().toISOString(),
      })),
      villages: mockStore.villages.map((v) => ({
        ...v,
        facility_id: MOCK_FACILITY_ID,
        created_at: new Date().toISOString(),
      })),
      profiles: demoProfiles(),
      ashas: mockStore.ashas,
      beneficiaries: mockStore.beneficiaries,
      visits: mockStore.visits,
      alerts: mockStore.alerts,
      audit: mockStore.auditLogs,
      settings: state.__ashaSettings ?? [defaultSettings(MOCK_ANM_ID)],
    });
  }
  async confirm(visit: Visit): Promise<ConfirmResult> {
    // All validation and mutations are synchronous: concurrent retries cannot interleave.
    if (!visit.confirmed_at)
      throw new RepositoryError("Explicit confirmation required", 400);
    const person = mockStore.beneficiaries.find(
      (b) => b.id === visit.beneficiary_id,
    );
    const worker = mockStore.ashas.find((a) => a.id === visit.asha_id);
    if (!person || !worker || person.asha_id !== worker.id)
      throw new RepositoryError(
        "Beneficiary is not assigned to this ASHA",
        400,
      );
    const existing = mockStore.visits.find(
      (v) => v.client_id === visit.client_id,
    );
    if (existing) {
      if (
        existing.asha_id !== worker.id ||
        existing.beneficiary_id !== person.id
      )
        throw new RepositoryError(
          "Client ID conflicts with another identity",
          409,
        );
      return structuredClone({
        visit: existing,
        alert: mockStore.alerts.find((a) => a.visit_id === existing.id) ?? null,
        created: false,
      });
    }
    let alert: Alert | null = null;
    if (visit.risk_level === "Refer" || visit.risk_level === "Urgent") {
      const settings =
        state.__ashaSettings?.find((s) => s.profile_id === worker.anm_id) ??
        defaultSettings(worker.anm_id!);
      alert = {
        id: crypto.randomUUID(),
        visit_id: visit.id,
        level: visit.risk_level,
        status: "new",
        acknowledged_at: null,
        acknowledged_by: null,
        escalate_at: new Date(
          Date.now() +
            60000 *
              (visit.risk_level === "Urgent"
                ? settings.urgent_escalation_minutes
                : settings.refer_escalation_minutes),
        ).toISOString(),
        created_at: visit.created_at,
        updated_at: visit.created_at,
        delivery_status:
          settings.notification_channel === "telegram"
            ? "pending"
            : "not_configured",
      };
    }
    const saved = structuredClone(visit);
    mockStore.visits.unshift(saved);
    if (alert) mockStore.alerts.unshift(alert);
    mockStore.auditLogs.push({
      id: crypto.randomUUID(),
      user_id: worker.profile_id,
      action: "VISIT_CONFIRMED",
      table_name: "visits",
      record_id: visit.id,
      old_data: null,
      new_data: structuredClone(saved),
      details: {
        risk_level: visit.risk_level,
        rule_version: visit.rule_version,
      },
      created_at: new Date().toISOString(),
    });
    mockStore.notifyListeners();
    return structuredClone({ visit: saved, alert, created: true });
  }
  async updateAlert(
    id: string,
    action: AlertAction,
    actorId: string,
  ): Promise<Alert> {
    const actor = demoProfiles().find((p) => p.id === actorId);
    if (!actor || !["anm", "mo", "admin"].includes(actor.role))
      throw new RepositoryError("Supervisor role required", 403);
    const alert = mockStore.alerts.find((a) => a.id === id);
    if (!alert) throw new RepositoryError("Alert not found", 404);
    const visit = mockStore.visits.find((v) => v.id === alert.visit_id);
    const worker = mockStore.ashas.find((a) => a.id === visit?.asha_id);
    if (actor.role !== "admin" && actor.facility_id !== worker?.facility_id)
      throw new RepositoryError("Outside supervisor scope", 403);
    const status = (
      {
        acknowledge: "acknowledged",
        refer: "referred",
        close: "closed",
      } as const
    )[action];
    if (!status) throw new RepositoryError("Invalid action", 400);
    if (alert.status === status) return structuredClone(alert);
    if (alert.status === "closed")
      throw new RepositoryError(
        "Closed alerts cannot be reopened by this action",
        409,
      );
    const before = structuredClone(alert),
      now = new Date().toISOString();
    alert.status = status;
    alert.updated_at = now;
    if (action === "acknowledge") {
      alert.acknowledged_at ??= now;
      alert.acknowledged_by ??= actorId;
    }
    mockStore.auditLogs.push({
      id: crypto.randomUUID(),
      user_id: actorId,
      action: `ALERT_${action.toUpperCase()}`,
      table_name: "alerts",
      record_id: id,
      old_data: before,
      new_data: structuredClone(alert),
      details: { status },
      created_at: now,
    });
    mockStore.notifyListeners();
    return structuredClone(alert);
  }
  async saveSettings(input: Settings): Promise<Settings> {
    const settings = SettingsSchema.parse(input);
    state.__ashaSettings = [
      ...(state.__ashaSettings ?? []).filter(
        (s) => s.profile_id !== settings.profile_id,
      ),
      structuredClone(settings),
    ];
    return structuredClone(settings);
  }
  async recordDelivery(id: string, d: Delivery) {
    const alert = mockStore.alerts.find((a) => a.id === id);
    if (!alert) throw new RepositoryError("Alert not found", 404);
    alert.delivery_status = d.status;
    alert.delivery_attempted_at = new Date().toISOString();
    alert.delivery_message_id = d.messageId ?? null;
    alert.delivery_error = d.error ?? null;
    mockStore.notifyListeners();
  }
  async reset() {
    mockStore.auditLogs = [];
    state.__ashaSettings = undefined;
    mockStore.reset();
  }
}

// The service key lives only in this server module. Never import it into a client component.
export class SupabaseRepository implements Repository {
  readonly mode = "supabase" as const;
  constructor(private client: SupabaseClient) {}
  async snapshot(): Promise<Snapshot> {
    const tables = [
      "facilities",
      "villages",
      "profiles",
      "ashas",
      "beneficiaries",
      "visits",
      "alerts",
      "audit_log",
      "settings",
    ] as const;
    // Explicit pagination avoids silently truncating the dataset at Supabase's default 1,000 rows.
    const results = await Promise.all(
      tables.map(async (table) => {
        const rows: unknown[] = [];
        for (let offset = 0; ; offset += 1000) {
          const { data, error } = await this.client
            .from(table)
            .select("*")
            .order(table === "settings" ? "profile_id" : "id")
            .range(offset, offset + 999);
          if (error)
            throw new RepositoryError(
              `Database read failed (${table}); check migrations and server configuration`,
            );
          rows.push(...(data ?? []));
          if (!data || data.length < 1000) return rows;
        }
      }),
    );
    return SnapshotSchema.parse(
      Object.fromEntries(
        tables.map((t, i) => [t === "audit_log" ? "audit" : t, results[i]]),
      ),
    );
  }
  async confirm(visit: Visit): Promise<ConfirmResult> {
    const { data, error } = await this.client.rpc("asha_confirm_visit", {
      payload: visit,
    });
    if (error)
      throw new RepositoryError(
        "Database could not confirm visit; no successful save was reported",
      );
    return z
      .object({
        visit: VisitSchema,
        alert: AlertSchema.nullable(),
        created: z.boolean(),
      })
      .parse(data);
  }
  async updateAlert(
    id: string,
    action: AlertAction,
    actor: string,
  ): Promise<Alert> {
    const { data, error } = await this.client.rpc("asha_update_alert", {
      p_alert_id: id,
      p_action: action,
      p_actor_id: actor,
    });
    if (error) {
      if (/closed alerts cannot be reopened/i.test(error.message))
        throw new RepositoryError("This case is already closed.", 409);
      if (/scope|role required/i.test(error.message))
        throw new RepositoryError("You are not allowed to act on this case.", 403);
      throw new RepositoryError("Database could not update alert");
    }
    return AlertSchema.parse(data);
  }
  async saveSettings(input: Settings): Promise<Settings> {
    const settings = SettingsSchema.parse(input);
    const { data, error } = await this.client
      .from("settings")
      .upsert(settings)
      .select()
      .single();
    if (error) throw new RepositoryError("Database could not save settings");
    return SettingsSchema.parse(data);
  }
  async recordDelivery(id: string, d: Delivery): Promise<void> {
    const { error } = await this.client
      .from("alerts")
      .update({
        delivery_status: d.status,
        delivery_attempted_at: new Date().toISOString(),
        delivery_message_id: d.messageId ?? null,
        delivery_error: d.error ?? null,
      })
      .eq("id", id);
    if (error)
      throw new RepositoryError("Database could not record alert delivery");
  }
  async reset(): Promise<void> {
    throw new RepositoryError(
      "Hosted database reset is disabled; use the explicit demo seed script",
      403,
    );
  }
}
const memory = new MemoryRepository();
let configured: { url: string; key: string; repo: Repository } | undefined;
export function getRepository(): Repository {
  if (typeof window !== "undefined")
    throw new Error("Repository is server-only");
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  // NEXT_PUBLIC_ values are fixed at build time, so a public URL alone (no server URL,
  // no key) is not a request to use the database: stay in keyless memory mode.
  if (!key && !process.env.SUPABASE_URL) return memory;
  if (!url || !key)
    throw new RepositoryError(
      "Supabase requires both its URL and server service-role key",
    );
  if (!configured || configured.url !== url || configured.key !== key)
    configured = {
      url,
      key,
      repo: new SupabaseRepository(
        createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
        }),
      ),
    };
  return configured.repo;
}
