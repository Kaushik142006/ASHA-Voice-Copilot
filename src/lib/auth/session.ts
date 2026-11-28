// Demo sign-in sessions: an HMAC-signed cookie per side (field worker, supervisor).
// Works in the Edge middleware and in Node route handlers (Web Crypto only).
// This is a demo identity picker over fictional accounts, NOT production authentication.

export type Side = "asha" | "anm";
export type Role = "asha" | "anm" | "mo" | "admin";
export interface Session {
  sub: string; // profile id
  role: Role;
  name: string;
  asha_id?: string; // field worker record id (ASHA side only)
  exp: number; // epoch seconds
}

export const COOKIE: Record<Side, string> = {
  asha: "asha_session",
  anm: "anm_session",
};
export const SUPERVISOR_ROLES: Role[] = ["anm", "mo", "admin"];
export const SESSION_HOURS = 12;

const enc = new TextEncoder();
let cachedKey: { secret: string; key: CryptoKey } | undefined;

/**
 * SESSION_SECRET if set. Otherwise derived from the server-only Supabase key, so a
 * hosted deployment is never left with a guessable secret. With neither (keyless local
 * Docker demo over fictional data) a fixed local secret is used.
 */
function secret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY)
    return `asha-session:${process.env.SUPABASE_SERVICE_ROLE_KEY}`;
  return "asha-voice-copilot-keyless-local-demo";
}
async function hmacKey() {
  const s = secret();
  if (cachedKey?.secret !== s)
    cachedKey = {
      secret: s,
      key: await crypto.subtle.importKey(
        "raw",
        enc.encode(s),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign", "verify"],
      ),
    };
  return cachedKey.key;
}
const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );

export async function signSession(
  data: Omit<Session, "exp">,
  hours = SESSION_HOURS,
): Promise<string> {
  const payload: Session = {
    ...data,
    exp: Math.floor(Date.now() / 1000) + hours * 3600,
  };
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(
    await crypto.subtle.sign("HMAC", await hmacKey(), enc.encode(body)),
  );
  return `${body}.${b64url(sig)}`;
}

export async function verifySession(
  token: string | undefined | null,
): Promise<Session | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify(
      "HMAC",
      await hmacKey(),
      fromB64url(sig),
      enc.encode(body),
    );
    if (!ok) return null;
    const s = JSON.parse(new TextDecoder().decode(fromB64url(body))) as Session;
    if (typeof s.exp !== "number" || s.exp < Date.now() / 1000) return null;
    return s;
  } catch {
    return null;
  }
}

/** Reads a side's session from a request's cookies. */
export async function sessionFrom(
  req: { cookies: { get(name: string): { value: string } | undefined } },
  side: Side,
): Promise<Session | null> {
  const s = await verifySession(req.cookies.get(COOKIE[side])?.value);
  if (!s) return null;
  if (side === "asha" && (s.role !== "asha" || !s.asha_id)) return null;
  if (side === "anm" && !SUPERVISOR_ROLES.includes(s.role)) return null;
  return s;
}
