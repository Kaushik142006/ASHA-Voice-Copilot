# Live Demo Presentation Checklist

Follow this checklist for a flawless, high-impact demonstration of **ASHA Voice Copilot**.

---

## 🛠️ Pre-Flight Verification (5 Minutes Before Presentation)

- [ ] **Start Dev Server**: Ensure server is running on `http://localhost:3000`.
- [ ] **Run Unit Tests**: Verify clinical rules pass:
  ```bash
  npx vitest run
  # Must report: 27 passed
  ```
- [ ] **Open Key Tabs**:
  1. Main Demo Studio: `http://localhost:3000/dev/demo`
  2. Architecture Flow: `http://localhost:3000/architecture`
  3. ASHA Mobile App: `http://localhost:3000/asha`
  4. ANM Supervising Dashboard: `http://localhost:3000/anm/dashboard`
  5. Voice Testbench: `http://localhost:3000/dev/lab`
- [ ] **Reset Seed State**: Click the **Reset** button in the Demo Studio header to ensure a clean starting state (Total Beneficiaries: 247, Visits: 48, High Risk: 3).
- [ ] **Check Audio**: Ensure speakers or earphones are unmuted to demonstrate audio read-back TTS.

---

## 🎙️ Live Demo Script (Step-by-Step)

### Phase 1: Problem & Vision (30 Seconds)
- **Say**: *"India has over 1 million ASHA workers, each managing 1,000+ villagers. Today they spend 40% of their day manually copying records into paper registers. Dangerous conditions like severe pre-eclampsia and acute gestational anemia are caught too late."*
- **Action**: Show `/architecture` slide or live page.

### Phase 2: The Marathi Home Visit & Confirmation (60 Seconds)
- **Navigate**: Open `/dev/demo`.
- **Say**: *"Rupali, our ASHA worker in Rampur, visits Sunita Shinde, who is 7 months pregnant. Rupali taps the mic and speaks naturally in Marathi."*
- **Action**:
  - Show the 390px mobile viewport on the left.
  - Trigger audio fixture or speak: *"सुनिता शिंदे, रामपूर, सात महिने गर्भवती, ब्लड प्रेशर 135/88, हिमोग्लोबिन 8.2"*.
  - Show the extracted fields populating with high confidence scores.
- **Key Safety Highlight**: *"Notice the audio read-back. The ASHA worker hears the key numbers read back in Marathi before anything is saved."*
- **Voice Correction**: Click *"नाही, दुरुस्त करा"* (Voice correction) and update BP to `138`. Show the audit trail capturing the correction.
- **Action**: Click Confirm. Show **Refer** flag with local Marathi referral instructions: *"प्राथमिक आरोग्य केंद्रात पाठवा."*
- **Core Rule**: *"Notice the label: 'Flags only. Does not diagnose.' The LLM never determined this risk level — our deterministic rule engine did."*

### Phase 3: Emergency Escalation (45 Seconds)
- **Say**: *"Now Rupali visits Anita Pawar. Anita has a systolic blood pressure of 152 and complains of a severe pounding headache."*
- **Action**:
  - Click **Simulate Urgent Alert** (or run Anita scenario).
  - Point attention to the ANM Dashboard on the right screen:
    - High-risk cases KPI flips to `4`.
    - Red emergency toast appears with sound alert.
    - Rampur marker pulses red on the Kavalur region map.
    - Click the alert row to open the full clinical drawer.

### Phase 4: Offline Resilience & Voice Query (45 Seconds)
- **Say**: *"What happens in remote villages with zero mobile signal?"*
- **Action**:
  - Toggle **Offline Mode** in Demo Studio.
  - Show the offline warning pill: *"Saved on phone. ANM will be alerted when you're online."*
  - Go to **मागील नोंदी (Past Visits)** and voice-search: *"सुनिता ची मागची भेट सांगा"*.
  - Show fuzzy matching instantly finding Sunita's record and reading the summary aloud.
  - Re-enable online mode and click **Sync Now** to demonstrate instant reconciliation.

---

## 🛡️ Key Talking Points for Judges' Q&A

1. **"Why not let Claude or GPT-4 assign the risk level?"**  
   *Answer*: In healthcare, probabilistic LLM judgments can hallucinate or shift with phrasing. We treat the LLM as an extraction parser into strict Zod schemas; risk is evaluated strictly by deterministic TypeScript rules complying with national MoHFW clinical guidelines.

2. **"How does this handle accents and noisy village environments?"**  
   *Answer*: We support Wispr Flow API with automatic fallback to Sarvam AI and Whisper. We also enforce an explicit audio read-back gate where the ASHA worker verifies the numbers before any record is committed.

3. **"Does this work without internet?"**  
   *Answer*: Yes. We run an offline-first architecture with Dexie (IndexedDB) and service worker caching. The deterministic risk engine runs entirely in the browser on-device, giving immediate referral guidance offline.
