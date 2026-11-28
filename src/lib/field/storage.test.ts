// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { offlineDb } from "@/lib/offline/dexieDb";
import {
  commitVisit,
  readDatabase,
  resetDatabase,
  saveDraft,
  syncVisits,
} from "./storage";
import { newDraft } from "./flow";
import { scenarios } from "./demo";
import { evaluateVisit } from "./risk";
import type { Visit } from "./types";
function visit(): Visit {
  const s = scenarios[2];
  const id = crypto.randomUUID();
  return {
    id,
    clientId: id,
    patientId: s.patient,
    asha: s.worker,
    language: s.locale,
    at: new Date().toISOString(),
    input: s.input,
    risk: evaluateVisit(s.input),
    confirmed: true,
    corrections: [],
    share: "queued",
    handled: false,
    outcome: "",
  };
}
beforeEach(async () => {
  await resetDatabase();
});
afterEach(() => {
  vi.unstubAllGlobals();
});
describe("durable confirmation and retry queue", () => {
  it("atomically clears a recoverable draft only after saving a confirmed visit", async () => {
    const v = visit();
    await saveDraft({
      ...newDraft(v.patientId),
      input: v.input,
      patientConfirmed: true,
    });
    expect((await readDatabase()).draft?.input.hb).toBe(6.2);
    await commitVisit(v);
    await commitVisit(v);
    const data = await readDatabase();
    expect(data.draft).toBeNull();
    expect(data.visits).toHaveLength(1);
    expect(data.visits[0].risk.level).toBe("red");
  });
  it("rejects an unconfirmed visit and retains the draft", async () => {
    const v = visit();
    await saveDraft(newDraft(v.patientId));
    await expect(
      commitVisit({ ...v, confirmed: false } as unknown as Visit),
    ).rejects.toThrow("confirmation");
    expect((await readDatabase()).visits).toHaveLength(0);
    expect((await readDatabase()).draft).not.toBeNull();
  });
  it("rejects an unknown identity rather than assigning another patient", async () => {
    const v = visit();
    await expect(
      commitVisit({ ...v, patientId: crypto.randomUUID() }),
    ).rejects.toThrow("identity");
    expect((await readDatabase()).visits).toHaveLength(0);
  });
  it("keeps a failed upload queued and retries once with the same client ID", async () => {
    const v = visit();
    await commitVisit(v);
    const request = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValue({
        ok: true,
        json: async () => ({ visit: { id: "server-id" } }),
      });
    vi.stubGlobal("fetch", request);
    expect(await syncVisits()).toBe(0);
    expect((await readDatabase()).visits[0].share).toBe("queued");
    await Promise.all([syncVisits(), syncVisits()]);
    expect(request).toHaveBeenCalledTimes(2);
    expect(JSON.parse(request.mock.calls[0][1].body).asha_id).toBe(
      "d0000000-0000-0000-0000-000000000002",
    );
    expect(JSON.parse(request.mock.calls[0][1].body).client_id).toBe(
      v.clientId,
    );
    expect(JSON.parse(request.mock.calls[1][1].body).client_id).toBe(
      v.clientId,
    );
    expect((await readDatabase()).visits[0].share).toBe("local");
    await syncVisits();
    expect(request).toHaveBeenCalledTimes(2);
  });
  it("requires a server receipt rather than treating any 200 response as delivery", async () => {
    await commitVisit(visit());
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }),
    );
    expect(await syncVisits()).toBe(0);
    expect((await readDatabase()).visits[0].share).toBe("queued");
  });
  it("does not lose a visit if the workspace write fails", async () => {
    const v = visit();
    await saveDraft(newDraft(v.patientId));
    const failure = vi
      .spyOn(offlineDb.workspace, "put")
      .mockRejectedValueOnce(new Error("disk full"));
    await expect(commitVisit(v)).rejects.toThrow();
    failure.mockRestore();
    expect((await readDatabase()).visits).toHaveLength(0);
    expect((await readDatabase()).draft).not.toBeNull();
  });
});

it("shows ANM acknowledgement only after reading a real server status and closes follow-up only on closed", async () => {
  const { pullDeliveryStatuses } = await import("./storage");
  const v = visit();
  await commitVisit(v);
  await offlineDb.visits.update(v.clientId, { sync_status: "synced" });
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        visits: [{ id: "server", client_id: v.clientId }],
        alerts: [
          {
            visit_id: "server",
            status: "acknowledged",
            acknowledged_at: "2026-11-28T04:30:00Z",
          },
        ],
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        visits: [{ id: "server", client_id: v.clientId }],
        alerts: [{ visit_id: "server", status: "closed" }],
      }),
    });
  vi.stubGlobal("fetch", request);
  await pullDeliveryStatuses();
  expect((await readDatabase()).visits[0]).toMatchObject({
    anmStatus: "acknowledged",
    handled: false,
  });
  await pullDeliveryStatuses();
  expect((await readDatabase()).visits[0]).toMatchObject({
    anmStatus: "closed",
    handled: true,
  });
});

it("uploads a visit saved while another upload is still running", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      calls.push(JSON.parse(String(init.body)).client_id);
      if (calls.length === 1) await gate;
      return new Response(JSON.stringify({ visit: { id: "v" } }), { status: 200 });
    }),
  );
  const first = visit();
  const second = visit();
  await commitVisit(first);
  const running = syncVisits();
  await new Promise((r) => setTimeout(r, 20));
  await commitVisit(second);
  const queuedRun = syncVisits();
  release();
  await running;
  await queuedRun;
  expect(calls).toEqual([first.clientId, second.clientId]);
});
