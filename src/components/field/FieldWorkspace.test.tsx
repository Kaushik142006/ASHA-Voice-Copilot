// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import "fake-indexeddb/auto";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import FieldWorkspace from "./FieldWorkspace";
import { readDatabase, resetDatabase } from "@/lib/field/storage";
import { translate } from "@/lib/field/i18n";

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
      getVoices: () =>
        ["mr", "kn", "hi", "ta", "en"].map((l) => ({ lang: `${l}-IN` })),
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
/** Let the last spoken question finish, then answer it. */
async function answer(text: string) {
  await act(async () =>
    spoken.at(-1)?.onend?.(new Event("end") as SpeechSynthesisEvent),
  );
  await reply(text);
}
async function startVoiceVisit() {
  await act(async () => click(".field-demo-cases button")); // Marathi case, identity still needs explicit confirmation
  await act(async () =>
    click(".field-identity-list + .field-identity-confirm + button"),
  );
  await act(async () => click(".field-mic"));
  await act(async () => click("dialog .field-primary"));
}

it("asks for all readings at once, then only what is missing, then symptoms, then saves on spoken confirmation", async () => {
  await startVoiceVisit();
  // One opening question names every reading.
  expect(spoken.at(-1)?.text).toContain("एकत्र सांगा");
  expect(spoken.at(-1)?.text).toContain("गर्भाचा महिना");
  expect(spoken.at(-1)?.text).toContain("हिमोग्लोबिन");
  await answer("सातवा महिना, BP 135 बाय 88");
  // Follow-up asks only for the missing Hb.
  expect(spoken.at(-1)?.text).toContain("हिमोग्लोबिन पण सांगा");
  expect(spoken.at(-1)?.text).not.toContain("बीपी");
  expect((await readDatabase()).visits).toHaveLength(0);
  await answer("8.2");
  // Then one open question about danger signs.
  expect(spoken.at(-1)?.text).toContain("काही त्रास आहे का");
  await answer("नाही");
  expect(host.querySelector(".field-review-fields")?.textContent).toContain(
    "8.2",
  );
  expect(spoken.at(-1)?.text).toContain("बरोबर असेल तर हो म्हणा");
  expect(spoken.at(-1)?.text).toContain("बीपी 135 बाय 88");
  await answer("हो");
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
    gestation: 7,
    systolic: 135,
    diastolic: 88,
    hb: 8.2,
  });
  expect(data.visits[0].input.transcript).toContain("नाही");
  expect(data.visits[0].share).toBe("queued");
});

it("fills a lone lower BP number, re-asks once when nothing is understood, and takes symptoms from free speech", async () => {
  await startVoiceVisit();
  // Only the upper BP number is said first.
  await answer("सातवा महिना, BP एकशे पस्तीस");
  expect(spoken.at(-1)?.text).toContain("पण सांगा");
  await answer("अठ्ठ्याऐंशी आहे");
  expect(spoken.at(-1)?.text).toContain("हिमोग्लोबिन पण सांगा");
  expect(spoken.at(-1)?.text).not.toContain("बीपी");
  // Nothing understood: say so and repeat the question.
  await answer("काय?");
  expect(spoken.at(-1)?.text).toContain("समजले नाही");
  await answer("आठ पॉइंट दोन");
  expect(spoken.at(-1)?.text).toContain("काही त्रास आहे का");
  await answer("तीव्र डोकेदुखी आहे, रक्तस्राव नाही");
  expect(host.querySelector(".field-review-fields")).toBeNull();
  await answer("नाही");
  const review = host.querySelector(".field-review-fields")?.textContent;
  expect(review).toContain("8.2");
  expect(review).toContain("135");
  expect(review).toContain("88");
  // The read-back names the headache as present and bleeding as absent.
  const readback = spoken.at(-1)?.text ?? "";
  expect(readback).toMatch(/डोकेदुखी[^.]*आहे/);
  expect(readback).toMatch(/रक्तस्राव[^.]*नाही/);
});

it("says back an impossible BP and repeats the question", async () => {
  await startVoiceVisit();
  await answer("सातवा महिना");
  expect(spoken.at(-1)?.text).toContain("बीपी आणि हिमोग्लोबिन पण सांगा");
  await answer("279");
  expect(spoken.at(-1)?.text).toContain("279");
  expect(spoken.at(-1)?.text).toContain("बीपी");
});

it("asks yes/no for an uncertain danger sign and blocks confirmation until answered (B23)", async () => {
  await startVoiceVisit();
  await answer(
    "सातवा महिना, BP 118 बाय 76, हिमोग्लोबिन 11.5, रक्तस्राव नहीं रुक रहा",
  );
  expect(host.querySelector(".field-heard")?.textContent).toContain("रक्तस्राव");
  // All readings given: straight to the open symptom question, then the yes/no check.
  expect(spoken.at(-1)?.text).toContain("काही त्रास आहे का");
  await answer("नाही");
  expect(spoken.at(-1)?.text).toContain("हो किंवा नाही");
  // No clear answer: the visit goes to review, where saving stays blocked.
  await answer("माहीत नाही बघते");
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

it("keeps a problem that is not on the danger-sign list instead of saying 'not understood'", async () => {
  await startVoiceVisit();
  await answer("सातवा महिना, BP 118 बाय 76, हिमोग्लोबिन 11.5");
  expect(spoken.at(-1)?.text).toContain("काही त्रास आहे का");
  await answer("उनको हल्के से पेट में दर्द है");
  expect(host.querySelector(".field-review-fields")).toBeNull();
  await answer("नाही");
  // No re-ask: straight to review, with her words kept and read back.
  expect(spoken.at(-1)?.text).not.toContain("समजले नाही");
  expect(host.querySelector(".field-complaints")?.textContent).toContain(
    "पेट में दर्द",
  );
  expect(spoken.at(-1)?.text).toContain("पेट में दर्द");
});

it("corrects Kannada month immediately and never replays the summary on review mic taps", async () => {
  await act(async () =>
    host
      .querySelectorAll<HTMLButtonElement>(".field-demo-cases button")[2]
      .click(),
  );
  await act(async () =>
    click(".field-identity-list + .field-identity-confirm + button"),
  );
  await act(async () => click(".field-mic"));
  await act(async () => click("dialog .field-primary"));
  await answer("ಗರ್ಭಧಾರಣೆಗೆ 3 ತಿಂಗಳು, BP 120 ಬೈ 80, ಹಿಮೋಗ್ಲೋಬಿನ್ 5.5");
  expect(host.querySelector(".field-review-fields")).toBeNull();
  await answer("ಇಲ್ಲ");
  expect(host.querySelector(".field-review-fields")?.textContent).toContain(
    "5.5",
  );
  const summaryCount = spoken.length;
  // First automatic summary finishes. The response edits the month directly on this page.
  await answer("ಗರ್ಭಿಣಿಯ ತಿಂಗಳು 4");
  expect(
    host.querySelector(".field-review-fields button")?.textContent,
  ).toContain("4");
  expect(host.querySelector("dialog[open]")).toBeNull();
  // Only a short acknowledgement of the change is spoken, never the summary.
  await vi.waitFor(() => expect(spoken).toHaveLength(summaryCount + 1));
  expect(spoken.at(-1)?.text).toContain("ಬದಲಾಯಿಸಲಾಗಿದೆ");
  expect(spoken.at(-1)?.text).not.toContain("ಸರಿಯಾಗಿವೆಯೇ");
  expect(host.querySelector(".field-review-status")?.textContent).toMatch(
    /3 → 4/,
  );
  await act(async () => click(".field-voice-confirm"));
  await flush();
  expect(spoken).toHaveLength(summaryCount + 1);
  await reply("grabhaniya thingalu 5");
  expect(
    host.querySelector(".field-review-fields button")?.textContent,
  ).toContain("5");
  await vi.waitFor(() => expect(spoken).toHaveLength(summaryCount + 2));
  expect(
    host.querySelector<HTMLInputElement>(".field-confirm-check input")?.checked,
  ).toBe(false);
  expect((await readDatabase()).visits).toHaveLength(0);
  // Only the read-back button explicitly plays the updated full record again.
  await act(async () =>
    spoken.at(-1)?.onend?.(new Event("end") as SpeechSynthesisEvent),
  );
  await act(async () => click(".field-readback-header button"));
  await flush();
  await vi.waitFor(() => expect(spoken).toHaveLength(summaryCount + 3));
  await act(async () =>
    spoken.at(-1)?.onend?.(new Event("end") as SpeechSynthesisEvent),
  );
  await act(async () => click(".field-voice-confirm"));
  await reply("ಹೌದು");
  await vi.waitFor(async () => {
    await flush();
    expect((await readDatabase()).visits).toHaveLength(1);
  });
  expect((await readDatabase()).visits[0].input).toMatchObject({
    gestation: 5,
    systolic: 120,
    diastolic: 80,
    hb: 5.5,
  });
});

it("asks for symptoms after yes, preserves them, and waits for no before review", async () => {
  await startVoiceVisit();
  await answer("सातवा महिना, BP 118 बाय 76, हिमोग्लोबिन 11.5");
  await answer("हो");
  expect(spoken.at(-1)?.text).toContain("दिसलेली लक्षणे सांगा");
  expect(host.querySelector(".field-review-fields")).toBeNull();
  await answer("तीव्र डोकेदुखी आहे");
  expect(spoken.at(-1)?.text).toContain("आणखी");
  expect(host.querySelector(".field-review-fields")).toBeNull();
  await answer("नाही");
  expect(host.querySelector(".field-review-symptoms")?.textContent).toContain(
    "डोकेदुखी",
  );
  expect((await readDatabase()).visits).toHaveLength(0);
});

const button = (label: string) =>
  [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) =>
    b.textContent?.includes(label),
  )!;
const timesSpoken = (fragment: string) =>
  spoken.filter((u) => u.text.includes(fragment)).length;

it("speaks the combined instruction once; mic retries listen without replaying it", async () => {
  await startVoiceVisit();
  expect(timesSpoken("एकत्र सांगा")).toBe(1);
  await act(async () =>
    spoken.at(-1)?.onend?.(new Event("end") as SpeechSynthesisEvent),
  );
  // Stop, then tap the mic again: it listens at once, without the long instruction.
  await act(async () => click(".field-mic"));
  const before = spoken.length;
  await act(async () => click(".field-mic"));
  await flush();
  expect(spoken).toHaveLength(before);
  expect(host.querySelector(".field-mic.listening")).not.toBeNull();
  // Nothing understood: one short retry line, not the full instruction.
  await reply("हम्म");
  expect(spoken.at(-1)?.text).toBe(translate("mr", "voice_retryShort"));
  expect(timesSpoken("एकत्र सांगा")).toBe(1);
  // The full instruction again only on an explicit request.
  await act(async () => button(translate("mr", "repeatInstructions")).click());
  await flush();
  expect(timesSpoken("एकत्र सांगा")).toBe(2);
});

it("fills all four readings from one combined answer", async () => {
  await startVoiceVisit();
  await answer("आठवा महिना, BP 120 बाय 80, हिमोग्लोबिन 10.2");
  const values = [
    ...host.querySelectorAll<HTMLInputElement>(".field-form-grid input"),
  ].map((i) => i.value);
  expect(values).toEqual(["8", "120", "80", "10.2"]);
  // Straight on to the symptom question: no reading is asked for again.
  expect(spoken.at(-1)?.text).toContain("काही त्रास आहे का");
});

it("'No other symptoms' opens review at once and keeps the danger sign already reported", async () => {
  await startVoiceVisit();
  await answer("सातवा महिना, BP 118 बाय 76, हिमोग्लोबिन 11.5");
  await answer("तीव्र डोकेदुखी आहे");
  expect(host.querySelector(".field-review-fields")).toBeNull();
  await act(async () => button(translate("mr", "noOtherSymptoms")).click());
  await flush();
  expect(host.querySelector(".field-review-fields")).not.toBeNull();
  const symptoms = host.querySelector(".field-review-symptoms")!.textContent!;
  expect(symptoms).toContain(translate("mr", "severe_headache"));
  expect(symptoms).toContain(translate("mr", "present"));
  // Unasked danger signs are not marked absent.
  expect(symptoms).not.toContain(translate("mr", "bleeding"));
  // A late answer from the cancelled question cannot pull her back to capture.
  await reply("नाही");
  expect(host.querySelector(".field-review-fields")).not.toBeNull();
  expect((await readDatabase()).visits).toHaveLength(0);
});

it("an unclear review correction changes nothing and says so", async () => {
  await startVoiceVisit();
  await answer("सातवा महिना, BP 118 बाय 76, हिमोग्लोबिन 11.5");
  await answer("नाही");
  const fieldsBefore = host.querySelector(".field-review-fields")!.textContent;
  await answer("हम्म काहीतरी");
  const status = host.querySelector(".field-review-status")!;
  expect(status.className).toContain("failed");
  expect(status.textContent).toContain(translate("mr", "couldNotUnderstand"));
  expect(host.querySelector(".field-review-fields")!.textContent).toBe(
    fieldsBefore,
  );
  expect(host.querySelector(".field-flash")).toBeNull();
  // Not busy: the mic is ready again.
  expect(host.querySelector(".field-voice-confirm")?.textContent).toContain(
    translate("mr", "voiceConfirm"),
  );
  expect((await readDatabase()).visits).toHaveLength(0);
});
