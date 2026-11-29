import { NextRequest, NextResponse } from "next/server";
import { sessionFrom } from "./session";

// Limits the routes that spend speech and LLM credits, one bucket per route (a guided
// visit turn calls speech-to-text, extraction and read-back, so a shared bucket ran out). In-memory per server instance: exact in
// Docker/`next start`; on serverless each warm instance counts separately, so the real
// ceiling is (limit × instances). Good enough to stop a leaked demo link draining credits.
const WINDOW_MS = 60_000;
export const LIMIT_PER_MINUTE = Number(process.env.RATE_LIMIT_PER_MINUTE || 60);

const g = globalThis as typeof globalThis & {
  __ashaRate?: Map<string, number[]>;
};
const hits: Map<string, number[]> = (g.__ashaRate ??= new Map());

export function hit(key: string, now = Date.now(), limit = LIMIT_PER_MINUTE) {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return {
      ok: false,
      retryAfter: Math.ceil((WINDOW_MS - (now - recent[0])) / 1000),
    };
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000)
    for (const [k, v] of hits)
      if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return { ok: true, retryAfter: 0 };
}

/** Returns a 429 response when the caller is over the limit, otherwise null. */
export async function rateLimited(req: NextRequest, bucket: string) {
  const s = (await sessionFrom(req, "asha")) ?? (await sessionFrom(req, "anm"));
  const who =
    s?.sub ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "anonymous";
  const r = hit(`${bucket}:${who}`);
  if (r.ok) return null;
  return NextResponse.json(
    { error: `Too many requests. Try again in ${r.retryAfter} s.` },
    { status: 429, headers: { "Retry-After": String(r.retryAfter) } },
  );
}
