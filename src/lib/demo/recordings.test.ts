import { it, expect } from "vitest";
import { pcmWav, recordingScripts } from "./recordings";
import { evaluateVisit } from "@/lib/risk";
it("writes an actual mono PCM WAV with a 16 kHz header, duration and clipped samples", () => {
  const buf = pcmWav(
      [new Float32Array(48000).fill(2), new Float32Array(48000).fill(0)],
      48000,
    ),
    v = new DataView(buf);
  expect(new TextDecoder().decode(buf.slice(0, 4))).toBe("RIFF");
  expect(v.getUint16(22, true)).toBe(1);
  expect(v.getUint32(24, true)).toBe(16000);
  expect(v.getUint32(40, true)).toBe(32000);
  expect(v.getInt16(44, true)).toBe(32767);
  expect(buf.byteLength).toBe(32044);
});
it("rejects empty, oversized and inconsistent audio", () => {
  expect(() => pcmWav([], 48000)).toThrow();
  expect(() =>
    pcmWav([new Float32Array(1), new Float32Array(2)], 48000),
  ).toThrow();
  expect(() => pcmWav([new Float32Array(47 * 16000)], 16000)).toThrow();
});
it("keeps four distinct scripts with expected deterministic flags", () => {
  expect(new Set(recordingScripts.map((s) => s.id)).size).toBe(4);
  for (const s of recordingScripts)
    expect(evaluateVisit({ ...s.expected, symptoms: [] }).level).toBe(
      s.expected.risk_level,
    );
});
