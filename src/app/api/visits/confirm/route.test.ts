import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
import { mockStore } from "@/lib/db/mockStore";
vi.mock("@/lib/notify", () => ({
  createNotifyAdapter: () => ({
    send: vi.fn().mockResolvedValue({ success: true }),
  }),
}));
const body = () => ({
  client_id: crypto.randomUUID(),
  beneficiary_id: "e0000000-0000-0000-0000-000000000001",
  language: "mr",
  structured: {
    gestation_months: 7,
    bp_systolic: 160,
    bp_diastolic: 110,
    hemoglobin: 8.2,
    symptoms: [],
  },
  confirmed_at: new Date().toISOString(),
});
const req = (data: unknown) =>
  new NextRequest("http://localhost/api/visits/confirm", {
    method: "POST",
    body: JSON.stringify(data),
    headers: { "Content-Type": "application/json" },
  });
describe("confirmation endpoint", () => {
  it("rejects missing explicit confirmation without writing a visit", async () => {
    const data = body();
    delete (data as Partial<typeof data>).confirmed_at;
    const count = mockStore.visits.length;
    expect((await POST(req(data))).status).toBe(400);
    expect(mockStore.visits.length).toBe(count);
  });
  it("uses one client ID for one visit and one alert, with server-computed risk", async () => {
    const data = body();
    const count = mockStore.visits.length;
    const alertCount = mockStore.alerts.length;
    const [a, b] = await Promise.all([
      POST(req({ ...data, risk_level: "Normal" })),
      POST(req(data)),
    ]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(mockStore.visits.length).toBe(count + 1);
    expect(mockStore.alerts.length).toBe(alertCount + 1);
    expect(mockStore.visits[0].risk_level).toBe("Urgent");
  });
  it("rejects unknown patients instead of creating a guessed record", async () => {
    const data = { ...body(), beneficiary_id: crypto.randomUUID() };
    expect((await POST(req(data))).status).toBe(400);
  });
  it("preserves symptom absence and reading sources", async () => {
    const data = body();
    const response = await POST(
      req({
        ...data,
        structured: {
          ...data.structured,
          symptoms: [],
          negative_symptoms: ["bleeding"],
          reading_sources: { hb: "mcp_card" },
        },
      }),
    );
    const result = await response.json();
    expect(result.visit.structured.negative_symptoms).toEqual(["bleeding"]);
    expect(result.visit.structured.reading_sources.hb).toBe("mcp_card");
  });
});
it("refuses a beneficiary assigned to another ASHA", async () => {
  const response = await POST(
    req({ ...body(), asha_id: "d0000000-0000-0000-0000-000000000002" }),
  );
  expect(response.status).toBe(400);
});
