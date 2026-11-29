import { afterEach, expect, it, vi } from "vitest";
import { speechConfiguration } from "./config";
afterEach(() => vi.unstubAllEnvs());
it("uses Gnani Prisma whenever its key is set, even if an old deployment says sarvam", () => {
  vi.stubEnv("GNANI_API_KEY", "test-key");
  vi.stubEnv("STT_PROVIDER", "sarvam");
  expect(speechConfiguration()).toMatchObject({
    configured: true,
    provider: "prisma",
    requiresWav: true,
  });
});
it("falls back to the configured provider without a Gnani key, and to the browser without any", () => {
  vi.stubEnv("GNANI_API_KEY", "");
  vi.stubEnv("STT_PROVIDER", "sarvam");
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  expect(speechConfiguration().provider).toBe("sarvam");
  vi.stubEnv("SARVAM_API_KEY", "");
  expect(speechConfiguration()).toMatchObject({
    configured: false,
    provider: "browser",
  });
});
