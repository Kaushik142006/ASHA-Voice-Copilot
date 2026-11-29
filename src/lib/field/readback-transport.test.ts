// @vitest-environment jsdom
import { afterEach, it, expect, vi } from "vitest";
import { speak, stopPlayback } from "./voice";
afterEach(() => {
  stopPlayback();
  vi.unstubAllGlobals();
});
it("shows device fallback explicitly and ignores a cancelled read-back callback", async () => {
  let utterance: SpeechSynthesisUtterance | undefined;
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: {
      getVoices: () => [{ lang: "kn-IN" }],
      cancel: vi.fn(),
      speak: (s: SpeechSynthesisUtterance) => {
        utterance = s;
      },
    },
  });
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      constructor(public text: string) {}
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
    },
  );
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue({
        ok: false,
        json: async () => ({ reason: "not_configured" }),
      }),
  );
  const onEnd = vi.fn(),
    observed: unknown[] = [];
  const changed = (e: Event) => observed.push((e as CustomEvent).detail);
  window.addEventListener("asha-readback-provider", changed);
  speak("ಬಿಪಿ 120/80", "kn", onEnd);
  await vi.waitFor(() => expect(utterance).toBeDefined());
  expect(observed).toContainEqual({
    provider: "browser",
    reason: "not_configured",
  });
  stopPlayback();
  utterance!.onend?.(new Event("end") as SpeechSynthesisEvent);
  expect(onEnd).not.toHaveBeenCalled();
  window.removeEventListener("asha-readback-provider", changed);
});
