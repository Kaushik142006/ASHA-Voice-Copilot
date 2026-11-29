// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { listen, resetSttConfigCache, type ListenHandle } from "./voice";
let started = 0;
let stops = 0;
let recorded = 0;
let handle: ListenHandle | undefined;
class BrowserRecognition {
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: unknown;
  onend: (() => void) | null = null;
  onerror: unknown;
  start() {
    started++;
  }
  stop() {
    this.onend?.();
  }
  abort() {
    this.onend?.();
  }
}
class Recorder {
  static isTypeSupported() {
    return true;
  }
  state = "inactive";
  mimeType = "audio/webm";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor() {
    recorded++;
  }
  start() {
    this.state = "recording";
  }
  requestData() {}
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({
      data: new Blob(["fictional-audio"], { type: "audio/webm" }),
    });
    this.onstop?.();
  }
}
beforeEach(() => {
  resetSttConfigCache();
  started = 0;
  stops = 0;
  recorded = 0;
  Object.defineProperty(window, "SpeechRecognition", {
    configurable: true,
    value: BrowserRecognition,
  });
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi
        .fn()
        .mockResolvedValue({ getTracks: () => [{ stop: () => stops++ }] }),
    },
  });
  vi.stubGlobal("MediaRecorder", Recorder);
});
afterEach(() => {
  handle?.abort?.();
  handle = undefined;
  vi.unstubAllGlobals();
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: undefined,
  });
});
it("uses real browser recognition without opening MediaRecorder when no server key is configured", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({ configured: false }),
      }),
  );
  handle = listen("hi", vi.fn(), vi.fn(), vi.fn());
  await vi.waitFor(() => expect(started).toBe(1));
  expect(recorded).toBe(0);
});
it("reports a configured speech-service failure instead of silently switching to browser recognition", async () => {
  const onText = vi.fn();
  const onError = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ configured: true }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({ error: "quota" }),
      }),
  );
  handle = listen("mr", onText, vi.fn(), onError);
  await vi.waitFor(() => expect(recorded).toBe(1));
  handle();
  await vi.waitFor(() => expect(onError).toHaveBeenCalledWith("network"));
  // What she said is not silently re-listened for by another engine.
  expect(started).toBe(0);
  expect(onText).not.toHaveBeenCalled();
  expect(stops).toBe(1);
});
it("does not start a microphone after the worker cancels a pending configuration request", async () => {
  let complete: ((value: unknown) => void) | undefined;
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    ),
  );
  handle = listen("ta", vi.fn(), vi.fn(), vi.fn());
  handle.abort?.();
  complete?.({ ok: true, json: async () => ({ configured: true }) });
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(started).toBe(0);
  expect(recorded).toBe(0);
});
it("reports a rate limit as such, not as a speech-service failure", async () => {
  const onError = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ configured: true }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        clone() {
          return this;
        },
        json: async () => ({ error: "Too many requests" }),
      }),
  );
  handle = listen("hi", vi.fn(), vi.fn(), onError);
  await vi.waitFor(() => expect(recorded).toBe(1));
  handle();
  await vi.waitFor(() => expect(onError).toHaveBeenCalledWith("limited"));
  expect(started).toBe(0);
});
