// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import "fake-indexeddb/auto";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import FieldWorkspace from "./FieldWorkspace";
import { readDatabase, resetDatabase } from "@/lib/field/storage";

let root: Root;
let host: HTMLDivElement;
let recognition: FakeRecognition;
let spoken: SpeechSynthesisUtterance[] = [];
class FakeRecognition {
  lang = "";
  continuous = false;
  interimResults = false;
  onresult:
    | ((event: {
        resultIndex: number;
        results: {
          length: number;
          [index: number]: { isFinal: boolean; 0: { transcript: string } };
        };
      }) => void)
    | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  start() {
    // The fake recognizer exposes the active instance for simulated speech events.
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    recognition = this;
  }
  stop() {
    this.onend?.();
  }
  abort() {
    this.onend?.();
  }
}
function click(selector: string) {
  const el = host.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`Missing ${selector}`);
  el.click();
}
async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 15));
  });
}
async function reply(text: string) {
  await act(async () =>
    recognition.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript: text } }],
    }),
  );
  await flush();
}
beforeEach(async () => {
  await resetDatabase();
  localStorage.clear();
  window.scrollTo = vi.fn();
  spoken = [];
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValue(new Error("network unavailable")),
  );
  Object.defineProperty(window, "SpeechRecognition", {
    configurable: true,
    value: FakeRecognition,
  });
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: {
      getVoices: () => [{ lang: "mr-IN" }],
      cancel: vi.fn(),
      speak: (utterance: SpeechSynthesisUtterance) => spoken.push(utterance),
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
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<FieldWorkspace />));
  await flush();
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
it("completes a guided voice visit, asks only missing Hb, then saves on explicit spoken confirmation", async () => {
  await act(async () => click(".field-demo-cases button")); // Marathi case, identity still needs explicit confirmation
  await act(async () =>
    click(".field-identity-list + .field-identity-confirm + button"),
  );
  await act(async () => click(".field-mic"));
  await act(async () => click("dialog .field-primary"));
  await reply("सातवा महिना, BP 135 बाय 88");
  expect(spoken.at(-1)?.text).toContain("हिमोग्लोबिन किती");
  expect((await readDatabase()).visits).toHaveLength(0);
  await act(async () =>
    spoken.at(-1)?.onend?.(new Event("end") as SpeechSynthesisEvent),
  );
  await reply("8.2");
  expect(host.querySelector(".field-review-fields")?.textContent).toContain(
    "8.2",
  );
  expect(spoken.at(-1)?.text).toContain("बरोबर असेल तर हो म्हणा");
  expect(spoken.at(-1)?.text).toContain("बीपी 135 बाय 88");
  await act(async () =>
    spoken.at(-1)?.onend?.(new Event("end") as SpeechSynthesisEvent),
  );
  await reply("हो");
  await vi.waitFor(async () => {
    await flush();
    expect((await readDatabase()).visits).toHaveLength(1);
  });
  expect(host.querySelector(".field-result")?.textContent).toContain(
    "भेट जतन झाली",
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 350));
  });
  const data = await readDatabase();
  expect(data.draft).toBeNull();
  expect(data.visits[0].input).toMatchObject({
    systolic: 135,
    diastolic: 88,
    hb: 8.2,
  });
  expect(data.visits[0].share).toBe("queued");
});

it("accepts spoken-word answers, asks only what is missing, and re-asks a misheard number once", async () => {
  await act(async () => click(".field-demo-cases button"));
  await act(async () =>
    click(".field-identity-list + .field-identity-confirm + button"),
  );
  await act(async () => click(".field-mic"));
  await act(async () => click("dialog .field-primary"));
  const next = async (text: string) => {
    await act(async () =>
      spoken.at(-1)?.onend?.(new Event("end") as SpeechSynthesisEvent),
    );
    await reply(text);
  };
  // Only the upper BP number is said first: the next question must be the LOWER number.
  await reply("सातवा महिना, BP एकशे पस्तीस");
  expect(spoken.at(-1)?.text).not.toContain("वरचा");
  const lowerQuestion = spoken.at(-1)?.text;
  await next("अठ्ठ्याऐंशी आहे");
  expect(spoken.at(-1)?.text).not.toBe(lowerQuestion);
  expect(spoken.at(-1)?.text).toContain("हिमोग्लोबिन किती");
  // A misheard answer gets one retry with a hint, not an endless loop.
  await next("काय?");
  expect(spoken.at(-1)?.text).toContain("फक्त आकडा");
  await next("आठ पॉइंट दोन");
  expect(host.querySelector(".field-review-fields")?.textContent).toContain(
    "8.2",
  );
  expect(host.querySelector(".field-review-fields")?.textContent).toContain(
    "135",
  );
  expect(host.querySelector(".field-review-fields")?.textContent).toContain(
    "88",
  );
});

it("says back an impossible BP instead of silently re-asking", async () => {
  await act(async () => click(".field-demo-cases button"));
  await act(async () =>
    click(".field-identity-list + .field-identity-confirm + button"),
  );
  await act(async () => click(".field-mic"));
  await act(async () => click("dialog .field-primary"));
  await reply("सातवा महिना");
  await act(async () =>
    spoken.at(-1)?.onend?.(new Event("end") as SpeechSynthesisEvent),
  );
  await reply("279");
  expect(spoken.at(-1)?.text).toContain("279");
  expect(spoken.at(-1)?.text).toContain("वरचा");
});

it("asks yes/no for an uncertain danger sign and blocks confirmation until answered (B23)", async () => {
  await act(async () => click(".field-demo-cases button"));
  await act(async () =>
    click(".field-identity-list + .field-identity-confirm + button"),
  );
  await act(async () => click(".field-mic"));
  await act(async () => click("dialog .field-primary"));
  await reply(
    "सातवा महिना, BP 118 बाय 76, हिमोग्लोबिन 11.5, रक्तस्राव नहीं रुक रहा",
  );
  expect(host.querySelector(".field-heard")?.textContent).toContain("रक्तस्राव");
  expect(spoken.at(-1)?.text).toMatch(/आहे का/);
  // No clear answer: the visit goes to review, where saving stays blocked.
  await act(async () =>
    spoken.at(-1)?.onend?.(new Event("end") as SpeechSynthesisEvent),
  );
  await reply("माहीत नाही बघते");
  await flush();
  expect(host.querySelector(".field-danger-check")).not.toBeNull();
  const confirm = host.querySelector<HTMLInputElement>(
    ".field-confirm-check input",
  )!;
  await act(async () => confirm.click());
  const saveButton = [
    ...host.querySelectorAll<HTMLButtonElement>(
      ".field-actions .field-primary",
    ),
  ].at(-1)!;
  expect(saveButton.disabled).toBe(true);
  // Answering "yes" removes the block and the sign counts as present.
  const yes = host.querySelector<HTMLButtonElement>(
    ".field-danger-row button",
  )!;
  await act(async () => yes.click());
  await flush();
  expect(host.querySelector(".field-danger-check")).toBeNull();
  // Changing an answer clears the "I checked" box; the ASHA ticks it again.
  const recheck = host.querySelector<HTMLInputElement>(
    ".field-confirm-check input",
  )!;
  if (!recheck.checked) await act(async () => recheck.click());
  const save = [
    ...host.querySelectorAll<HTMLButtonElement>(
      ".field-actions .field-primary",
    ),
  ].at(-1)!;
  expect(save.disabled).toBe(false);
});
