import { performance } from "node:perf_hooks";
import { spawnSync } from "node:child_process";
import { pcmWav } from "../../../src/lib/demo/recordings";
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
/** Observe the app adapter's fetch response without changing its request or result contract. */
export async function captureFetchResponse<T>(run: () => Promise<T>) {
  const original = globalThis.fetch;
  let responseBody: Promise<unknown> | undefined;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await original(input, init);
    responseBody = response
      .clone()
      .json()
      .catch(() => ({ status: response.status }));
    return response;
  }) as typeof fetch;
  try {
    const value = await run();
    return { value, raw: await responseBody };
  } catch (error) {
    if (responseBody)
      (error as Error & { raw?: unknown }).raw = await responseBody;
    throw error;
  } finally {
    globalThis.fetch = original;
  }
}
/** Convert PCM WAV input to the mono 16 kHz format used by the app's Prisma path. */
export function normalizeWavBuffer(input: Buffer) {
  const converted = spawnSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      "pipe:0",
      "-ac",
      "1",
      "-ar",
      "16000",
      "-c:a",
      "pcm_s16le",
      "-f",
      "wav",
      "pipe:1",
    ],
    { input, maxBuffer: 32 * 1024 * 1024 },
  );
  if (converted.status === 0 && converted.stdout.length) {
    assertPrismaWav(converted.stdout);
    return converted.stdout;
  }

  if (
    input.toString("ascii", 0, 4) !== "RIFF" ||
    input.toString("ascii", 8, 12) !== "WAVE"
  )
    throw new Error("Audio must be WAV or convertible by ffmpeg");

  let offset = 12;
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let format = 0;
  let dataOffset = -1;
  let dataLength = 0;
  while (offset + 8 <= input.length) {
    const chunk = input.toString("ascii", offset, offset + 4);
    const declaredLength = input.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (
      chunk === "fmt " &&
      declaredLength >= 16 &&
      start + 16 <= input.length
    ) {
      format = input.readUInt16LE(start);
      channels = input.readUInt16LE(start + 2);
      sampleRate = input.readUInt32LE(start + 4);
      bitsPerSample = input.readUInt16LE(start + 14);
    }
    if (chunk === "data") {
      dataOffset = start;
      // Some streaming WAV responses leave both RIFF/data lengths at 0xffffffff.
      dataLength = Math.min(declaredLength, input.length - start);
      break;
    }
    if (declaredLength === 0xffffffff || declaredLength > input.length - start)
      break;
    offset = start + declaredLength + (declaredLength % 2);
  }
  if (
    format !== 1 ||
    ![1, 2].includes(channels) ||
    !sampleRate ||
    bitsPerSample !== 16 ||
    dataOffset < 0 ||
    dataLength < channels * 2 ||
    dataLength % (channels * 2) !== 0
  )
    throw new Error(
      "Unsupported WAV; expected 16-bit PCM with one or two channels",
    );

  const frames = dataLength / (channels * 2);
  if (frames / sampleRate > 30)
    throw new Error("Prisma accepts audio clips up to 30 seconds");
  const samples = Array.from(
    { length: channels },
    () => new Float32Array(frames),
  );
  for (let frame = 0; frame < frames; frame++)
    for (let channel = 0; channel < channels; channel++)
      samples[channel][frame] =
        input.readInt16LE(dataOffset + (frame * channels + channel) * 2) /
        32768;
  const wav = Buffer.from(pcmWav(samples, sampleRate));
  assertPrismaWav(wav);
  return wav;
}
function assertPrismaWav(wav: Buffer) {
  if (
    wav.length < 44 ||
    wav.toString("ascii", 0, 4) !== "RIFF" ||
    wav.toString("ascii", 8, 12) !== "WAVE" ||
    wav.readUInt32LE(24) !== 16000 ||
    wav.readUInt16LE(22) !== 1 ||
    wav.readUInt16LE(34) !== 16 ||
    wav.readUInt32LE(40) !== wav.length - 44 ||
    wav.length > 44 + 30 * 16000 * 2
  )
    throw new Error("Audio normalization did not produce mono 16 kHz PCM WAV");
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
