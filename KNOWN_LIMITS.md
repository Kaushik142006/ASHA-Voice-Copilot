# Prototype limits

## Clinical scope

This prototype is for fictional pregnancy visits, not clinical use. Risk rules and referral text need clinician verification against current guidance. Existing code treats isolated severe headache, blurred vision and reduced fetal movement as Urgent; the original idea described some of these as Amber. This frontend upgrade preserves those rules instead of silently changing clinical severity. Face/hand swelling without another flag is marked as an incomplete assessment because the current engine has no standalone rule for it. No “safe” conclusion is shown.

Measurements can be absent. Implausible entries are retained locally as unverified, with a remeasurement notice and urgent call controls where relevant. The server schema rejects values outside its accepted bounds, so these records may remain queued until corrected in a new visit. No warning should be treated as a diagnosis or a substitute for assessment.

## Voice

The new ASHA workspace uses the browser's speech recognition service, not the legacy paid-provider chain. Availability varies by browser, OS, language and connectivity. Regional recognition accuracy, real courtyard noise and live microphone behavior still need testing on an Android phone with representative speakers. The automated guided-flow test uses simulated speech and synthesis events.

Text-to-speech requires an installed voice matching the chosen language. If it is absent or fails, the app shows the transcript and explicit confirmation controls. It does not silently read Indic text in an English voice. The browser controls end-of-speech timing; an exact two-second silence timeout is not implemented.

The local extractor deliberately supports a bounded vocabulary: labelled BP pairs, Hb, gestation, native digits, a small set of number words and supported symptom terms. It is not a general multilingual clinical parser. Native-script interface and symptom negation examples require native-speaker validation. Unknown wording must be checked manually.

No audio is recorded into IndexedDB by the new screen. Offline speech-to-text and queued raw-audio processing are not implemented. Offline manual entry and deterministic warnings are available once the production shell has been cached online.

## Data, security and delivery

The prototype has no real login, authorization, encryption-at-rest, consent audit service or production data retention controls. Patient registration and cross-device ASHA history are outside this frontend pass. Seed consent and household details belong to fictional records. Do not enter real patient information.

Local drafts and visits use IndexedDB; preferences contain only language and the configured demo ANM contact. Export downloads fictional local visits. Reset clears local demo records only; it does not reset the server. Browser storage can be cleared by the user or the OS. The server is a single-process in-memory demo; a restart resets its visits and alerts. Idempotency is guaranteed only within that process lifetime, with the same client ID.

“Received by demo server” is not an ANM acknowledgement. Dashboard acknowledgement is a separate manual action. There is no SMS, WhatsApp, automated call, background medical-officer escalation or guarantee that a referral is acted on. The 108 link opens the phone dialler when tapped; no call is made automatically.

Existing developer pages and secondary ANM screens retain earlier demonstration functionality and are not all audited or rebuilt. Legacy server adapters may still return mock outputs; the new worker screen does not use them. Their presence must not be presented as tested production integration.

## Submission verification

The repository includes a standalone Next.js Docker build and a Compose startup command. If Docker is unavailable on the development machine, the actual image build must still be checked on another machine or in CI. A successful local Next.js build does not prove the Docker image starts. The CI template is provided in `docs/ci/prototype-check.yml.example`; it is not active because the available GitHub push credential lacks workflow permission.

A live microphone trial, native-speaker review, a real Android offline reload, a public/unlisted YouTube recording under three minutes and a text-readable pitch PDF remain separate checks before submission.
