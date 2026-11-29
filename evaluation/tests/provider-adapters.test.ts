import { describe, it, expect, afterEach } from "vitest";
import { prisma } from "../../scripts/benchmark/providers/prisma";
import { saaras } from "../../scripts/benchmark/providers/saaras";
import { bhashiniAsr } from "../../scripts/benchmark/providers/bhashini-asr";
import { timbre } from "../../scripts/benchmark/providers/timbre";
import { bulbul } from "../../scripts/benchmark/providers/bulbul";
import { bhashiniTts } from "../../scripts/benchmark/providers/bhashini-tts";
import { missing, secretSafe } from "../../scripts/benchmark/providers/shared";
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
