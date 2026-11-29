import { describe, it, expect, afterEach } from "vitest";
import { prisma } from "../../scripts/benchmark/providers/prisma";
import { saaras } from "../../scripts/benchmark/providers/saaras";
import { bhashiniAsr } from "../../scripts/benchmark/providers/bhashini-asr";
import { timbre } from "../../scripts/benchmark/providers/timbre";
import { bulbul } from "../../scripts/benchmark/providers/bulbul";
import { bhashiniTts } from "../../scripts/benchmark/providers/bhashini-tts";
import {
  missing,
  secretSafe,
  normalizeWavBuffer,
} from "../../scripts/benchmark/providers/shared";
const saved = new Map<string, string | undefined>();
function unset(k: string) {
  if (!saved.has(k)) saved.set(k, process.env[k]);
  delete process.env[k];
}
afterEach(() => {
  for (const [k, v] of saved)
    v === undefined ? delete process.env[k] : (process.env[k] = v);
  saved.clear();
});
describe("benchmark adapters", () => {
  it("normalizes a streaming Timbre WAV sentinel header to Prisma-compatible 16 kHz PCM", () => {
    const frames = 2400;
    const input = Buffer.alloc(44 + frames * 2);
    input.write("RIFF", 0);
    input.writeUInt32LE(0xffffffff, 4);
    input.write("WAVEfmt ", 8);
    input.writeUInt32LE(16, 16);
    input.writeUInt16LE(1, 20);
    input.writeUInt16LE(1, 22);
    input.writeUInt32LE(24000, 24);
    input.writeUInt32LE(48000, 28);
    input.writeUInt16LE(2, 32);
    input.writeUInt16LE(16, 34);
    input.write("data", 36);
    input.writeUInt32LE(0xffffffff, 40);
    for (let i = 0; i < frames; i++) input.writeInt16LE(1200, 44 + i * 2);

    const output = normalizeWavBuffer(input);
    expect(output.toString("ascii", 0, 4)).toBe("RIFF");
    expect(output.readUInt32LE(24)).toBe(16000);
    expect(output.readUInt16LE(22)).toBe(1);
    expect(output.readUInt32LE(40)).toBe(output.length - 44);
    expect(output.length).toBe(44 + 1600 * 2);
  });
  it("rejects non-WAV synthetic audio when ffmpeg is unavailable", () => {
    expect(() => normalizeWavBuffer(Buffer.from("not-audio"))).toThrow(
      "Audio must be WAV or convertible by ffmpeg",
    );
  });
  it("Prisma mock echoes the fictional reference", async () =>
    expect(
      (
        await prisma.run({
          id: "x",
          lang: "hi",
          text: "fictional",
          audio: Buffer.alloc(0),
          mock: true,
        })
      ).text,
    ).toBe("fictional"));
  it("Saaras mock echoes the fictional reference", async () =>
    expect(
      (
        await saaras.run({
          id: "x",
          lang: "mr",
          text: "fictional",
          audio: Buffer.alloc(0),
          mock: true,
        })
      ).text,
    ).toBe("fictional"));
  it("Bhashini ASR mock echoes the fictional reference", async () =>
    expect(
      (
        await bhashiniAsr.run({
          id: "x",
          lang: "kn",
          text: "fictional",
          audio: Buffer.alloc(0),
          mock: true,
        })
      ).text,
    ).toBe("fictional"));
  it("Timbre mock is deterministic and keyless", async () =>
    expect(
      (
        await timbre.run({
          id: "x",
          lang: "kn",
          text: "hello",
          audio: Buffer.alloc(0),
          mock: true,
        })
      ).raw,
    ).toMatchObject({ mock: true }));
  it("Bulbul mock is deterministic and keyless", async () =>
    expect(
      (
        await bulbul.run({
          id: "x",
          lang: "ta",
          text: "hello",
          audio: Buffer.alloc(0),
          mock: true,
        })
      ).raw,
    ).toMatchObject({ mock: true }));
  it("Bhashini TTS mock is deterministic and keyless", async () =>
    expect(
      (
        await bhashiniTts.run({
          id: "x",
          lang: "hi",
          text: "hello",
          audio: Buffer.alloc(0),
          mock: true,
        })
      ).raw,
    ).toMatchObject({ mock: true }));
  it("reports missing Gnani key without its value", () => {
    unset("GNANI_API_KEY");
    expect(prisma.missingReason()).toBe("missing GNANI_API_KEY");
  });
  it("reports missing Sarvam key without its value", () => {
    unset("SARVAM_API_KEY");
    expect(saaras.missingReason()).toBe("missing SARVAM_API_KEY");
  });
  it("reports missing Bhashini ASR credentials", () => {
    for (const k of [
      "BHASHINI_USER_ID",
      "BHASHINI_ULCA_API_KEY",
      "BHASHINI_PIPELINE_ID",
    ])
      unset(k);
    expect(bhashiniAsr.missingReason()).toContain("BHASHINI_USER_ID");
  });
  it("reports missing Timbre key", () => {
    unset("GNANI_API_KEY");
    expect(timbre.missingReason()).toContain("GNANI_API_KEY");
  });
  it("scrubs sensitive response fields recursively", () =>
    expect(
      secretSafe({
        transcript: "ok",
        apiKey: "hidden",
        nested: { authorization: "hidden", value: 1 },
      }),
    ).toEqual({ transcript: "ok", nested: { value: 1 } }));
  it("reports absent environment names only", () =>
    expect(missing(["GNANI_API_KEY"])).toBe(
      process.env.GNANI_API_KEY ? "" : "missing GNANI_API_KEY",
    ));
});
