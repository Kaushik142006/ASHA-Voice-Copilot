import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getRepository,
  MemoryRepository,
  SupabaseRepository,
} from "./repository";
import { MOCK_ANM_ID, type Visit } from "./schema";
const repo = new MemoryRepository();
const visit = (): Visit => ({
  id: crypto.randomUUID(),
  client_id: crypto.randomUUID(),
  beneficiary_id: "e0000000-0000-0000-0000-000000000001",
  asha_id: "d0000000-0000-0000-0000-000000000001",
  language: "mr",
  structured: { hemoglobin: 6.2, symptoms: [] },
  field_confidence: {},
  risk_level: "Urgent",
  risk_reasons: ["HB_CRITICAL"],
  rule_version: "1.0",
  confirmed_at: new Date().toISOString(),
  visit_date: new Date().toISOString(),
  created_at: new Date().toISOString(),
});
afterEach(() => vi.unstubAllEnvs());
describe("repository contract", () => {
  it("defaults to memory but rejects partial Supabase setup", () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(getRepository().mode).toBe("memory");
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    expect(() => getRepository()).toThrow("both");
  });
  it("does not save unconfirmed or cross-worker visits", async () => {
    const v = visit();
    await expect(repo.confirm({ ...v, confirmed_at: null })).rejects.toThrow(
      "confirmation",
    );
    await expect(
      repo.confirm({ ...v, asha_id: "d0000000-0000-0000-0000-000000000002" }),
    ).rejects.toThrow("assigned");
  });
  it("saves once under concurrent retries and snapshots cannot mutate stored rows", async () => {
    const v = visit();
    const results = await Promise.all([repo.confirm(v), repo.confirm(v)]);
    expect(results.map((r) => r.created)).toEqual([true, false]);
    const s = await repo.snapshot();
    expect(s.visits.filter((x) => x.client_id === v.client_id)).toHaveLength(1);
    expect(s.alerts.filter((x) => x.visit_id === v.id)).toHaveLength(1);
    expect(s.audit.filter((x) => x.record_id === v.id)).toHaveLength(1);
    s.visits.find((x) => x.id === v.id)!.structured.hemoglobin = 12;
    expect(
      (await repo.snapshot()).visits.find((x) => x.id === v.id)!.structured
        .hemoglobin,
    ).toBe(6.2);
  });
  it("audits acknowledgement once, preserving first acknowledgement and preventing reopening", async () => {
    const r = await repo.confirm(visit());
    const a = await repo.updateAlert(r.alert!.id, "acknowledge", MOCK_ANM_ID);
    const b = await repo.updateAlert(a.id, "acknowledge", MOCK_ANM_ID);
    expect(a).toEqual(b);
    expect(
      (await repo.snapshot()).audit.filter((x) => x.record_id === a.id),
    ).toHaveLength(1);
    await repo.updateAlert(a.id, "close", MOCK_ANM_ID);
    await expect(
      repo.updateAlert(a.id, "acknowledge", MOCK_ANM_ID),
    ).rejects.toThrow("Closed");
    await expect(
      repo.updateAlert(a.id, "close", "c0000000-0000-0000-0000-000000000002"),
    ).rejects.toThrow("Supervisor");
  });
  it("audit rows carry a UUID, the actor and before/after values", async () => {
    const r = await repo.confirm(visit());
    await repo.updateAlert(r.alert!.id, "acknowledge", MOCK_ANM_ID);
    const row = (await repo.snapshot()).audit.find(
      (x) => x.record_id === r.alert!.id,
    )!;
    expect(row.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(row.user_id).toBe(MOCK_ANM_ID);
    expect((row.old_data as { status: string }).status).toBe("new");
    expect((row.new_data as { status: string }).status).toBe("acknowledged");
  });
  it("never silently falls back on a Supabase write error", async () => {
    const remote = new SupabaseRepository({
      rpc: vi
        .fn()
        .mockResolvedValue({ data: null, error: { message: "outage" } }),
    } as unknown as SupabaseClient);
    await expect(remote.confirm(visit())).rejects.toThrow("no successful save");
  });
  it("refuses resetting a hosted database", async () => {
    const remote = new SupabaseRepository({} as SupabaseClient);
    await expect(remote.reset()).rejects.toThrow("disabled");
  });
});
