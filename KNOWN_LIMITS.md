# Known limits

## Clinical
- A prototype for fictional visits, not for clinical use. Thresholds and symptom rules (`src/lib/risk/thresholds.ts`) need clinician verification against current MoHFW/PMSMA guidance.
- "Other complaints" (anything outside the 8 danger signs, e.g. abdominal pain or fever) are recorded for the ANM but do not affect the flag. Severe abdominal pain and high fever may need their own rules after clinician review.
- Isolated severe headache, blurred vision, bleeding and reduced fetal movement are treated as Urgent. Swelling on its own marks the assessment incomplete; no "safe" conclusion is ever shown.
- Values outside the accepted range are kept on the device as unverified with a remeasure notice. The server refuses them.

## Voice and language
- Accuracy has not been tested with real ASHA speakers, dialects or courtyard noise. No consented real recordings yet (roadmap 3.6).
- The built-in extractor is deliberately narrow (labelled readings, native digits, number words, negation). Kannada and Tamil number words and the interface translations still need **native-speaker review** (`docs/NUMBER_WORDS_REVIEW.md`).
- The browser speech fallback depends on the browser, OS and installed voices. An Indic text is never read in an English voice; the transcript and buttons are shown instead.
- Speech needs the network. Offline, the ASHA types the readings; local warnings still work.
- The visit map background is OpenStreetMap tiles and needs the network; village pins still show without it. Village locations are fictional. The PHC/CHC/hospital network on the map is fictional reference data, and distances are straight-line, not road distance.
- The ANM side's interface is in English (answers to enquiries come in the question's language).
- Bhashini ASR is implemented as an optional provider (3.8), but has not been tested against a live account. See server configuration instructions.

## Security and data
- Sign-in is a **demo identity picker** over fictional accounts, not real authentication. Anyone with the URL can pick any identity.
- No consent records (4.4) and no hardened security headers (4.5). No data-deletion workflow.
- The rate limit is kept in memory for each server instance.
- Without Supabase, records live in server memory and are lost on restart. Browser records survive, but are not replayed into a reset server.
- Sarvam credits are finite. Nothing here is free forever.

## Alerts
- Telegram goes to one configured chat (`TELEGRAM_CHAT_ID`), not to a chat chosen per ANM.
- The escalation timer is shown, but **nothing is sent automatically when it runs out** (5.1 not done). No SMS, WhatsApp or automated call. The 108 button only opens the phone dialler.
- "Received by server" is not the same as an ANM acknowledgement; the two are shown separately.

## Not built
- Patient registration, FHIR/ABDM export, HMIS reports and data-protection page (remaining Phases 6–7). The rule matrix and process-impact panel are implemented; neither demonstrates clinical approval or health outcomes.
- Not yet verified: a live microphone trial on an Android phone over HTTPS, three runs in a row on the deployed URL, and Lighthouse accessibility.

- Current Gnani Prisma/Timbre adapters are contract-tested but not live-tested: no `GNANI_API_KEY` was available during implementation. Browser fallback is explicit. Kannada wording and voice quality still need a native speaker listening to the actual provider output.
