# ASHA Voice Copilot (आशा व्हॉइस कॉपायलट)
> **A Voice-First, Multilingual Health-Record Assistant for India's Frontline Community Health Workers.**
> *Speak • Record • Alert • Care — From a Voice to a Healthier India.*

---

## 🌟 Executive Overview

In rural India, over **1 million Accredited Social Health Activists (ASHAs)** visit pregnant mothers and newborns daily. Today, they are overburdened with physical registers and complex government digital forms, causing data lag and missed early warnings for high-risk pregnancies (anemia, pre-eclampsia, hemorrhage).

**ASHA Voice Copilot** transforms community healthcare delivery:
1. **Multilingual Voice Intake**: An ASHA speaks a routine home visit naturally in her own language (**Hindi, Marathi, Kannada, Tamil, or English**).
2. **Real-Time Speech-to-Text & Extraction**: Powered by Wispr Flow API (with fallback to Sarvam AI and Whisper), speech is transcribed with low latency (<450ms) and extracted into a structured clinical schema.
3. **Confirmed Read-Back Gate**: The assistant reads key numbers back via audio TTS. The ASHA can confirm or use voice correction (*"No, 138"*). No alert is ever generated without human verification.
4. **Deterministic Risk Engine**: Clinical risk levels (**Normal, Refer, Urgent**) are evaluated **strictly by a deterministic TypeScript rule module** with 100% test coverage. **The LLM never judges clinical risk.**
5. **Real-Time ANM Escalation**: Supervising Auxiliary Nurse Midwives (ANMs) receive instant alerts on their dashboard with geographic risk mapping, automated WhatsApp/SMS alerts, and spoken referral instructions.
6. **Offline-First Resilience**: Full IndexedDB persistence via Dexie ensures complete functionality in remote zero-connectivity villages, with automatic background sync when connection is restored.
7. **Zero-API-Key Out of the Box**: Ships with robust mock adapters for all external dependencies (STT, LLM, TTS, SMS, Supabase), running end-to-end with zero configuration.

---

## 🛡️ Non-Negotiable Clinical & Architectural Rules

| Rule # | Principle | Implementation Enforcement |
|:---|:---|:---|
| **Rule 1** | **Deterministic Risk Engine** | Risk is computed **ONLY** by `evaluateVisit()` in `src/lib/risk/engine.ts`. The LLM's role ends at structured entity extraction; it is strictly forbidden from assigning clinical risk. |
| **Rule 2** | **Human Confirmation Gate** | No visit is committed or alert generated until the ASHA confirms the audio read-back (or corrects a misheard number). |
| **Rule 3** | **Zero Diagnostic Copy** | UI copy strictly avoids diagnostic claims. The app uses *"flagged"*, *"high-risk reading"*, and *"refer"*. All screens prominently display: `Flags only. Does not diagnose.` |
| **Rule 4** | **Accessible Tri-Color Visuals** | Risk levels are always rendered as **Icon + Word + Color** (never color alone): `Normal` (Green), `Refer` (Amber), `Urgent` (Red). |
| **Rule 5** | **Strict Multilingual i18n** | All user-facing strings are localized across **Hindi (`hi`), Marathi (`mr`), Kannada (`kn`), Tamil (`ta`), and English (`en`)**. |
| **Rule 6** | **Zero API-Key Guarantee** | Every external provider (Wispr, Sarvam, Anthropic Claude, Twilio, Supabase) sits behind adapter interfaces with built-in realistic mock implementations. |
| **Rule 7** | **Large Tabular Numerals** | All vital numbers (BP, Hb, Gestation) use monospace tabular figures (`tabular-nums`) and are sized at >= 18px on mobile for thumb clarity in rural sunlight. |

---

## 📐 Architecture & Pipeline

```mermaid
flowchart LR
    A["ASHA Worker<br/>(Hindi, Marathi, Kannada, Tamil)"] -->|"Spoken Visit"| B["STT Engine<br/>(Wispr Flow / Sarvam / Mock)"]
    B -->|"Raw Transcript"| C["LLM Extraction<br/>(Structured Zod Schema)"]
    C -->|"Extracted Values"| D["Read-Back Audio<br/>(TTS Confirmation Gate)"]
    D -->|"ASHA Confirms / Corrects"| E["Deterministic Risk Engine<br/>(TypeScript Rules)"]
    E -->|"Normal / Refer / Urgent"| F["Realtime Alert & ANM Hub<br/>(WebSocket / Dashboard / SMS)"]
    F --> G["Primary Health Centre (PHC)<br/>Early Clinical Care"]
```

### Visual References
- **Interactive React Architecture**: Visit `/architecture` for a step-by-step animated walkthrough of data payloads, confidence scores, and rule triggers.
- **Split-Screen Studio**: Visit `/dev/demo` to run ASHA mobile and ANM dashboard side-by-side with automated 3-minute scripted demo runs.

---

## 🚀 Quick Start (Zero Setup Required)

### 1. Prerequisites
- Node.js 18+ (tested on Node 20 & 22)
- npm or pnpm

### 2. Installation & Running
```bash
# Clone the repository
git clone https://github.com/your-username/asha-voice-copilot.git
cd asha-voice-copilot

# Install dependencies
npm install

# Run Vitest test suite (Deterministic clinical rules)
npm test

# Start Next.js development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser:
- **ASHA Mobile App**: [http://localhost:3000/asha](http://localhost:3000/asha)
- **ANM Dashboard**: [http://localhost:3000/anm/dashboard](http://localhost:3000/anm/dashboard)
- **Demo Studio (Split-Screen)**: [http://localhost:3000/dev/demo](http://localhost:3000/dev/demo)
- **Interactive Architecture**: [http://localhost:3000/architecture](http://localhost:3000/architecture)
- **Voice Testbench (40 Cases)**: [http://localhost:3000/dev/lab](http://localhost:3000/dev/lab)

---

## ⚙️ Environment Variables (Optional)

The application runs in full zero-key mock mode by default. To connect live production providers, configure `.env.local`:

```bash
# STT Provider: mock | wispr | sarvam | whisper
STT_PROVIDER=mock
WISPR_API_KEY=your_wispr_flow_key
SARVAM_API_KEY=your_sarvam_key

# LLM Extraction Provider: mock | claude
LLM_PROVIDER=mock
ANTHROPIC_API_KEY=your_anthropic_key

# TTS Provider: browser | sarvam
TTS_PROVIDER=browser

# Notification Provider: mock | telegram | twilio
NOTIFY_PROVIDER=mock
TWILIO_ACCOUNT_SID=your_sid
TWILIO_AUTH_TOKEN=your_token

# Supabase (Optional for cloud sync; Dexie is used locally)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

---

## 🎬 3-Minute Demo Walkthrough Script

For hackathons, evaluators, and judges, navigate to `/dev/demo` and follow this 3-act sequence:

### Act 1: The Everyday Visit & Voice Correction (Marathi)
1. Select **Sunita Shinde** scenario in Marathi.
2. Click **Start Recording** on the ASHA mobile app. ASHA speaks: *"सुनिता शिंदे, रामपूर, सात महिने गर्भवती, ब्लड प्रेशर 135/88, हिमोग्लोबिन 8.2"*.
3. Review the extracted fields. The audio readback asks: *"ब्लड प्रेशर 135/88, हिमोग्लोबिन 8.2, बरोबर आहे का?"*.
4. Click **"नाही, दुरुस्त करा" (Voice Correction)** and say: *"नाही, 138"* (No, 138).
5. The systolic field updates live to `138` with audit trail tracking.
6. Click **Confirm**. Deterministic engine flags **Refer** due to moderate anemia (Hb 8.2 < 11.0 g/dL). ASHA receives localized referral advice: *"प्राथमिक आरोग्य केंद्रात पाठवा."*

### Act 2: Emergency Detection & Real-Time Escalation
1. Select **Anita Pawar** scenario.
2. ASHA speaks: *"अनिता पवार, रामपूर, आठ महिने, बीपी 152/104, तीव्र डोकेदुखी"*.
3. System extracts BP 152/104 and danger symptom `severe_headache`.
4. Upon confirmation, deterministic engine flags **Urgent (Red)**.
5. Watch the ANM Dashboard on the right screen:
   - High-risk cases counter increments (`3 -> 4`).
   - Flashing red emergency toast appears: *"New Urgent Alert: Anita Pawar (Rampur)"*.
   - Rampur pin on the Kavalur region map pulses red.

### Act 3: Offline Resilience & Voice Query
1. Toggle the **Offline Mode** switch in the demo header.
2. Record and confirm a visit. Notice the phone displays: *"Saved on phone. ANM will be alerted when you're online."*
3. Open **मागील नोंदी (Past Visits)** on mobile and use voice search: *"सुनिता ची मागील भेट सांगा"*.
4. Fuzzy matching (Soundex + Levenshtein) locates Sunita's record and speaks the audio summary back in Marathi.
5. Re-enable network; click **Sync Now** to show instant batch reconciliation with the ANM dashboard.

---

## 🧪 Automated Test Suite

Deterministic risk calculation is backed by comprehensive unit tests covering all national health guidelines (MoHFW & WHO maternal risk guidelines):
- Severe systolic hypertension (BP >= 160)
- Moderate hypertension (BP >= 140/90)
- Severe anemia (Hb < 7.0 g/dL)
- Moderate anemia (Hb 7.0 - 10.9 g/dL)
- Danger symptoms (headache, vision changes, convulsions, bleeding, absent fetal movement)
- Multi-condition precedence rules

Run the test suite:
```bash
npx vitest run
# ✓ src/lib/risk/engine.test.ts (27 tests)
```

---

## 👥 Authors & Public Health Mission

Developed with ❤️ for India's frontline healthcare champions.  
*Building technology that listens, protects, and empowers.*
#   A S H A - V o i c e - C o p i l o t  
 