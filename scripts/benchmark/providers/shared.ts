import { performance } from "node:perf_hooks";
export function missing(keys: string[]) {
  const absent = keys.filter((k) => !process.env[k]?.trim());
  return absent.length ? `missing ${absent.join(", ")}` : null;
}
export function secretSafe(raw: any): any {
  if (Array.isArray(raw)) return raw.map(secretSafe);
  if (raw && typeof raw === "object")
    return Object.fromEntries(
      Object.entries(raw)
        .filter(
          ([k]) => !/(key|token|authorization|secret|credential)/i.test(k),
        )
        .map(([k, v]) => [k, secretSafe(v)]),
    );
  if (typeof raw === "string")
    return raw.replace(/(?:sk-|Bearer\s+)[A-Za-z0-9._-]{12,}/g, "[REDACTED]");
  return raw;
}
export async function fetchTimed(
  url: string,
  init: RequestInit,
  timeout = 20000,
) {
  const start = performance.now(),
    controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      redirect: "error",
    });
    if (!res.ok)
      throw Object.assign(new Error(`HTTP ${res.status}`), {
        status: res.status,
      });
    const reader = res.body?.getReader();
    if (!reader) throw new Error("Provider response has no body");
    const chunks: Uint8Array[] = [];
    let firstAudioByteMs: number | undefined;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      if (firstAudioByteMs === undefined)
        firstAudioByteMs = performance.now() - start;
      chunks.push(part.value);
    }
    const bytes = Buffer.concat(chunks.map((x) => Buffer.from(x)));
    return {
      bytes,
      latencyMs: performance.now() - start,
      firstAudioByteMs,
      contentType: res.headers.get("content-type") ?? "",
    };
  } catch (e: any) {
    if (controller.signal.aborted)
      throw Object.assign(new Error("Provider request timed out"), {
        timeout: true,
      });
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
export function audioBuffer(clip: Buffer) {
  return Uint8Array.from(clip).buffer;
}
export function textToWav(text: string) {
  const seconds = Math.max(1, Math.min(3, Math.ceil(text.length / 20))),
    rate = 16000,
    n = seconds * rate,
    buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF");
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++)
    buf.writeInt16LE(
      Math.sin((2 * Math.PI * 440 * i) / rate) * 1200,
      i * 2 + 44,
    );
  return buf;
}
