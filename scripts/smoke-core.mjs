import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:3000";
async function request(path, body, method = body ? "POST" : "GET") {
  const response = await fetch(new URL(path, base), {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  return {
    response,
    data: response.headers.get("content-type")?.includes("application/json")
      ? await response.json()
      : await response.text(),
  };
}
// Compose --detach may return before Next.js binds its port. Readiness is separate from business assertions.
let ready = false;
for (let attempt = 0; attempt < 30; attempt++) {
  try {
    const { response } = await request("/asha");
    if (response.ok) {
      ready = true;
      break;
    }
  } catch {}
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
assert.ok(ready, "Production server did not become ready within 30 seconds");
for (const path of ["/asha", "/anm/dashboard", "/anm/enquiry"]) {
  const { response } = await request(path);
  assert.equal(response.status, 200, `${path} must load`);
}
const config = await request("/api/stt");
assert.equal(
  config.data.configured,
  false,
  "Run this smoke test with external speech disabled",
);
const initial = await request("/api/anm/data");
assert.equal(initial.response.status, 200);
const person = initial.data.beneficiaries[0];
assert.ok(person?.id, "Seeded demo identity must be available");
const body = {
  client_id: randomUUID(),
  beneficiary_id: person.id,
  language: "en",
  raw_transcript: "Fictional test: 7 months, BP 118 by 76, Hb 6.2",
  structured: {
    gestation_months: 7,
    bp_systolic: 118,
    bp_diastolic: 76,
    hemoglobin: 6.2,
    symptoms: [],
    out_of_range_flags: [],
  },
};
const unconfirmed = await request("/api/visits/confirm", body);
assert.equal(
  unconfirmed.response.status,
  400,
  "Unconfirmed visits must be refused",
);
const unchanged = await request("/api/anm/data");
assert.equal(
  unchanged.data.visits.length,
  initial.data.visits.length,
  "Refusal must not persist a visit",
);
body.confirmed_at = new Date().toISOString();
const start = Date.now();
const confirmed = await request("/api/visits/confirm", body);
assert.equal(confirmed.response.status, 200);
assert.equal(confirmed.data.visit.risk_level, "Urgent");
const arrived = await request("/api/anm/data");
const deliveryMs = Date.now() - start;
assert.equal(
  arrived.data.visits.filter((v) => v.client_id === body.client_id).length,
  1,
  "Visit must reach supervisor data",
);
const matchingAlerts = arrived.data.alerts.filter(
  (a) => a.visit_id === confirmed.data.visit.id,
);
assert.equal(matchingAlerts.length, 1, "One actual urgent alert must exist");
const repeated = await request("/api/visits/confirm", body);
assert.equal(repeated.response.status, 200);
assert.equal(
  repeated.data.visit.id,
  confirmed.data.visit.id,
  "Retry must retain original server visit",
);
const afterRetry = await request("/api/anm/data");
assert.equal(
  afterRetry.data.visits.filter((v) => v.client_id === body.client_id).length,
  1,
);
assert.equal(
  afterRetry.data.alerts.filter((a) => a.visit_id === confirmed.data.visit.id)
    .length,
  1,
);
const acknowledgement = await request(
  "/api/visits/confirm",
  { alert_id: matchingAlerts[0].id, action: "acknowledge" },
  "PATCH",
);
assert.equal(acknowledgement.response.status, 200);
const received = await request("/api/anm/data");
const alert = received.data.alerts.find((a) => a.id === matchingAlerts[0].id);
assert.equal(alert.status, "acknowledged");
assert.ok(alert.acknowledged_at);
console.log(
  JSON.stringify({
    result: "PASS",
    keyless: true,
    routes: 3,
    confirmationRequired: true,
    risk: "Urgent",
    duplicateVisits: 0,
    duplicateAlerts: 0,
    acknowledgementPersisted: true,
    deliveryMs,
  }),
);
