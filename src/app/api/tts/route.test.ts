import { it, expect, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
import { pcmWav } from "@/lib/demo/recordings";
const req = (body: unknown) =>
  new NextRequest("http://localhost/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("reports unconfigured cloud speech honestly and exposes no credentials", async () => {
  vi.stubEnv("TTS_PROVIDER", "timbre");
  vi.stubEnv("GNANI_API_KEY", "");
  vi.stubEnv("SARVAM_API_KEY", "unrelated-sarvam-test-key");
  const r = await POST(req({ text: "ಅಳತೆ ಪರಿಶೀಲಿಸಿ", language: "kn" }));
  expect(r.status).toBe(503);
  const body = await r.text();
  expect(JSON.parse(body).reason).toBe("not_configured");
  expect(body).not.toContain("unrelated-sarvam-test-key");
});
it("passes exact Kannada read-back numbers to Timbre and labels actual playback source", async () => {
  vi.stubEnv("TTS_PROVIDER", "timbre");
  vi.stubEnv("GNANI_API_KEY", "private-test-key");
  vi.stubEnv("GNANI_TTS_MODEL", "timbre-v3.0");
  const f = vi
    .fn()
    .mockResolvedValue({
      ok: true,
      arrayBuffer: async () => pcmWav([new Float32Array(1000)], 16000),
    });
  vi.stubGlobal("fetch", f);
  const r = await POST(
    req({ text: "ಗರ್ಭಧಾರಣೆಗೆ 4 ತಿಂಗಳು. BP 120/80. Hb 8.2.", language: "kn" }),
  );
  expect(r.status).toBe(200);
  const sent = JSON.parse(f.mock.calls[0][1].body);
  expect(sent.text).toContain("ನಾಲ್ಕು");
  expect(sent.text).toContain("ನೂರ ಇಪ್ಪತ್ತು");
  expect(sent.text).toContain("ಎಂಬತ್ತು");
  expect(sent.text).toContain("ಎಂಟು ಪಾಯಿಂಟ್ ಎರಡು");
  expect((await r.json()).provider).toBe("timbre");
});
it("refuses overlong read-backs instead of silently dropping their final fields", async () => {
  const f = vi.fn();
  vi.stubGlobal("fetch", f);
  expect(
    (await POST(req({ text: "x".repeat(2500), language: "kn" }))).status,
  ).toBe(400);
  expect(f).not.toHaveBeenCalled();
});
