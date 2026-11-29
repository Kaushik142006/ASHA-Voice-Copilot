import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:3000";
// One cookie jar holding both demo sign-ins (asha_session and anm_session).
const jar = new Map();
async function request(path, body, method = body ? "POST" : "GET", opts = {}) {
  const response = await fetch(new URL(path, base), {
    method,
    redirect: "manual",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(opts.anonymous || !jar.size
        ? {}
        : { Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") }),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  for (const c of response.headers.getSetCookie?.() ?? []) {
    const [pair] = c.split(";");
    const i = pair.indexOf("=");
    jar.set(pair.slice(0, i), pair.slice(i + 1));
  }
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
    const { response } = await request("/login");
    if (response.ok) {
      ready = true;
      break;
    }
  } catch {}
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
assert.ok(ready, "Production server did not become ready within 30 seconds");
// Signed out: pages redirect to sign-in and APIs refuse.
for (const path of ["/asha", "/anm/dashboard", "/anm/enquiry"]) {
  const { response } = await request(path, undefined, "GET", {
    anonymous: true,
  });
  assert.equal(response.status, 307, `${path} must require sign-in`);
  assert.match(response.headers.get("location") ?? "", /\/login/);
}
for (const path of ["/api/anm/data", "/api/field/data", "/api/query"]) {
  const { response } = await request(path, undefined, "GET", {
    anonymous: true,
  });
  assert.equal(response.status, 401, `${path} must require sign-in`);
}
// Demo sign-in: supervisor first, then the ASHA who owns the chosen woman.
const identities = await request("/api/auth/profiles");
const anm = identities.data.supervisors.find((p) => p.role === "anm");
assert.equal(
  (await request("/api/auth/login", { side: "anm", id: anm.id })).response
    .status,
  200,
);
const reset = await request("/api/dev/reset", {});
assert.equal(reset.response.status, 403, "Reset must be admin-only");
for (const path of ["/asha", "/anm/dashboard", "/anm/enquiry"]) {
  const { response } = await request(path);
  if (path === "/asha") continue; // ASHA side signs in below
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
assert.equal(
  (await request("/api/auth/login", { side: "asha", id: person.asha_id }))
    .response.status,
  200,
);
assert.equal((await request("/asha")).response.status, 200, "/asha must load");
const own = await request("/api/field/data");
assert.ok(own.data.patients.length > 0);
assert.ok(
  own.data.patients.every((p) => p.ashaId === person.asha_id),
  "An ASHA must only see her own women",
);
const body = {
  client_id: randomUUID(),
  beneficiary_id: person.id,
  asha_id: person.asha_id,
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
// Credit-spending routes are rate limited per user.
let limited = 0;
// One more than the per-route limit (60 a minute by default) must be refused.
for (let i = 0; i < 65; i++) {
  const r = await request("/api/query", { question: "Open alerts" });
  if (r.response.status === 429) limited++;
}
assert.ok(limited > 0, "Sarvam routes must be rate limited");
console.log(
  JSON.stringify({
    result: "PASS",
    signInRequired: true,
    resetAdminOnly: true,
    ashaScoped: true,
    rateLimited: true,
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
