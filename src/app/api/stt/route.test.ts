import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "./route";
afterEach(() => vi.unstubAllEnvs());
it("reports browser fallback without a key and does not expose credentials when configured", async () => {
  vi.stubEnv("SARVAM_API_KEY", "");
  vi.stubEnv("STT_PROVIDER", "sarvam");
  expect(await (await GET()).json()).toMatchObject({
    configured: false,
    provider: "browser",
  });
  vi.stubEnv("SARVAM_API_KEY", "test-only-not-a-real-secret");
  const response = await GET();
  const text = await response.text();
  expect(JSON.parse(text).configured).toBe(true);
  expect(text).not.toContain("test-only-not-a-real-secret");
});
it("does not fabricate a transcript when audio and explicit demo intent are absent", async () => {
  vi.stubEnv("SARVAM_API_KEY", "");
  vi.stubEnv("STT_PROVIDER", "mock");
  const response = await POST(
    new NextRequest("http://localhost/api/stt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }),
  );
  expect(response.status).toBe(400);
  const data = await response.json();
  expect(data.transcript).toBeUndefined();
});
