// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import RecordingsPage from "./page";
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
it("keeps recording disabled until a speaker alias and publication permission are provided", async () => {
  const mic = vi.fn();
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: mic },
  });
  await act(async () => root.render(<RecordingsPage />));
  const start = () =>
    [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "Start recording",
    )!;
  expect(start().disabled).toBe(true);
  const input = host.querySelector<HTMLInputElement>(
    'input:not([type="checkbox"])',
  )!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input, "Team speaker A");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(start().disabled).toBe(true);
  await act(async () =>
    host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click(),
  );
  expect(start().disabled).toBe(false);
  expect(mic).not.toHaveBeenCalled();
});
it("reports microphone denial and allows retry without claiming a recording was made", async () => {
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi.fn().mockRejectedValue(new Error("permission denied")),
    },
  });
  vi.stubGlobal("MediaRecorder", class {});
  await act(async () => root.render(<RecordingsPage />));
  const input = host.querySelector<HTMLInputElement>(
    'input:not([type="checkbox"])',
  )!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input, "Team speaker");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
  });
  await act(async () =>
    [...host.querySelectorAll("button")]
      .find((b) => b.textContent === "Start recording")!
      .click(),
  );
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "Recording failed",
  );
  expect(host.querySelector("audio")).toBeNull();
  expect(
    [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "Start recording",
    )!.disabled,
  ).toBe(false);
});
